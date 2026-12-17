const crypto = require('crypto')
const path = require('path')
const readline = require('readline/promises')
const dotenv = require('dotenv')
const mongoose = require('mongoose')
const { connectDatabase } = require('../config/database')
const User = require('../models/User')
const InfrastructureService = require('../models/InfrastructureService')
const DemoServiceState = require('../models/DemoServiceState')
const Change = require('../models/Change')
const Verification = require('../models/Verification')
const Audit = require('../models/Audit')
const { users, services, changeTemplates, getChangeSchedule, addDays, addHours } = require('./seed')

const expectedDatabase = 'putback_prod'
const seedPrefix = 'putback-prod-demo-'
const extensionStatuses = ['pending', 'approved', 'rejected', 'pending', 'approved', 'rejected', 'pending', 'approved']

function validateProductionSeedEnvironment(environment) {
  if (environment.NODE_ENV !== 'production') {
    throw new Error('Production seeding requires NODE_ENV=production.')
  }
  if (
    typeof environment.MONGODB_PROD_URI !== 'string' ||
    !/^mongodb(?:\+srv)?:\/\//.test(environment.MONGODB_PROD_URI)
  ) {
    throw new Error('MONGODB_PROD_URI must be set to a MongoDB connection string.')
  }
}

function isProductionDatabaseConfirmed(answer) {
  return answer === expectedDatabase
}

async function confirmProductionDatabase() {
  if (!process.stdin.isTTY) {
    throw new Error('Production seeding requires an interactive terminal for confirmation.')
  }
  const prompt = readline.createInterface({ input: process.stdin, output: process.stdout })
  try {
    const answer = await prompt.question(
      `Type ${expectedDatabase} to confirm synthetic writes to that production database: `,
    )
    if (!isProductionDatabaseConfirmed(answer)) {
      throw new Error('Production database confirmation did not match; no seed writes were made.')
    }
  } finally {
    prompt.close()
  }
}

function syntheticEvent(seedId, action, actor, timestamp, details) {
  return {
    syntheticSeedId: `${seedPrefix}${seedId}`,
    action,
    actor,
    timestamp,
    details,
    synthetic: true,
  }
}

async function createIfMissing(Model, query, document, label) {
  const existing = await Model.findOne(query)
  if (existing) {
    if (!existing.synthetic) {
      throw new Error(`Refusing to overwrite non-synthetic ${label}.`)
    }
    return { document: existing, created: false }
  }
  return { document: await Model.create({ ...document, synthetic: true }), created: true }
}

async function upsertSyntheticHistory(Model, seedId, document, label) {
  const syntheticSeedId = `${seedPrefix}${seedId}`
  const existing = await Model.findOne({ syntheticSeedId })
  if (existing) {
    if (!existing.synthetic) {
      throw new Error(`Refusing to overwrite non-synthetic ${label}.`)
    }
    return false
  }
  await Model.create({ ...document, synthetic: true, syntheticSeedId })
  return true
}

function buildChangeEvents(seedId, owner, lead, schedule, extension) {
  const events = [
    syntheticEvent(
      `${seedId}-created`,
      'created',
      owner,
      schedule.requestedAt,
      'Synthetic demonstration change created.',
    ),
    syntheticEvent(
      `${seedId}-metadata-update`,
      'change_updated',
      owner,
      addHours(schedule.requestedAt, 1),
      'Synthetic change metadata reviewed and rollback instructions confirmed.',
    ),
  ]

  if (schedule.status === 'closed_verified') {
    events.push(
      syntheticEvent(
        `${seedId}-verification-failed`,
        'verification_failed',
        owner,
        addHours(schedule.closedAt, -2),
        'Synthetic historical condition mismatch; not a live HTTP verification.',
      ),
      syntheticEvent(
        `${seedId}-verification-succeeded`,
        'verification_succeeded',
        owner,
        schedule.closedAt,
        'Synthetic historical result; not a live HTTP verification.',
      ),
      syntheticEvent(
        `${seedId}-closed-verified`,
        'closed_verified',
        owner,
        schedule.closedAt,
        'Synthetic historical closure with synthetic verification evidence.',
      ),
    )
  } else if (schedule.status === 'closed_unverified') {
    events.push(
      syntheticEvent(
        `${seedId}-closed-unverified`,
        'closed_unverified',
        lead,
        schedule.closedAt,
        'Synthetic historical manual closure; not verification evidence.',
      ),
    )
  }

  if (extension) {
    const action = extension.status === 'pending'
      ? 'extension_requested'
      : extension.status === 'approved'
        ? 'extension_approved'
        : 'extension_rejected'
    events.push(
      syntheticEvent(
        `${seedId}-${action}`,
        action,
        extension.status === 'pending' ? owner : lead,
        extension.status === 'pending' ? extension.requestedAt : extension.approvedAt,
        extension.notes || extension.reason,
      ),
    )
  }

  return events.sort((left, right) => left.timestamp - right.timestamp)
}

async function seedUsers() {
  const seededUsers = []
  for (const seedUser of users) {
    const existing = await User.findOne({ email: seedUser.email })
    if (existing) {
      if (!existing.synthetic || existing.role !== seedUser.role) {
        throw new Error(`Refusing to reuse a non-synthetic or mismatched account for ${seedUser.email}.`)
      }
      seededUsers.push(existing)
      continue
    }
    const created = await User.create({
      ...seedUser,
      synthetic: true,
      password: crypto.randomBytes(48).toString('base64url'),
    })
    seededUsers.push(created)
  }
  return seededUsers
}

async function seedServices() {
  const port = Number(process.env.PORT) || 5000
  for (const service of services) {
    await createIfMissing(
      InfrastructureService,
      { key: service.key },
      {
        ...service,
        healthUrl: `http://127.0.0.1:${port}/api/demo/internal/services/${service.key}/snapshot`,
        active: true,
        state: {
          debugEnabled: false,
          maintenanceEnabled: false,
          featureFlagEnabled: false,
          replicaCount: service.key === 'worker-cluster' ? 4 : 3,
        },
      },
      `infrastructure service ${service.key}`,
    )
  }
}

async function seedDemoStates(seededUsers) {
  for (const owner of seededUsers) {
    for (const service of services) {
      const replicaCount = service.key === 'worker-cluster' ? 4 : 3
      await createIfMissing(
        DemoServiceState,
        { owner: owner._id, serviceKey: service.key },
        {
          owner: owner._id,
          serviceKey: service.key,
          baseline: {
            debugEnabled: false,
            maintenanceEnabled: false,
            featureFlagEnabled: false,
            replicaCount,
          },
          debugEnabled: false,
          maintenanceEnabled: false,
          featureFlagEnabled: false,
          replicaCount,
        },
        `demo state for ${service.key}`,
      )
    }
  }
}

async function seedChanges(seededUsers, now) {
  const [lead, ...engineers] = seededUsers
  const changes = []

  for (let index = 0; index < 40; index += 1) {
    const seedId = `phase6-${String(index + 1).padStart(3, '0')}`
    const syntheticSeedId = `${seedPrefix}${seedId}`
    const existing = await Change.findOne({ syntheticSeedId })
    if (existing) {
      if (!existing.synthetic) {
        throw new Error(`Refusing to overwrite non-synthetic change ${syntheticSeedId}.`)
      }
      changes.push(existing)
      continue
    }

    const template = changeTemplates[index % changeTemplates.length]
    const [title, changeType, target, conditionField, baselineValue, description, riskLevel] = template
    const owner = engineers[index % engineers.length]
    const schedule = getChangeSchedule(index, now)
    const extensionStatus = index < extensionStatuses.length ? extensionStatuses[index] : null
    const extensionRequestedAt = addDays(schedule.requestedAt, 1)
    const extension = extensionStatus
      ? {
          syntheticSeedId: `${seedPrefix}${seedId}-extension`,
          requestedBy: owner._id,
          requestedAt: extensionRequestedAt,
          newExpiresAt: addDays(schedule.expiresAt, 3),
          reason: 'Synthetic demonstration request for additional operational validation time.',
          status: extensionStatus,
          ...(extensionStatus === 'pending'
            ? {}
            : {
                approvedBy: lead._id,
                approvedAt: addHours(extensionRequestedAt, 4),
                notes: extensionStatus === 'approved'
                  ? 'Synthetic approval for the stated validation window.'
                  : 'Synthetic rejection; preserve the original expiry.',
              }),
        }
      : null
    const expiresAt = extensionStatus === 'approved'
      ? extension.newExpiresAt
      : schedule.expiresAt
    const events = buildChangeEvents(seedId, owner._id, lead._id, schedule, extension)
    const expectedValue = conditionField === 'replicaCount' ? baselineValue : false
    const change = await Change.create({
      synthetic: true,
      syntheticSeedId,
      title: `${title} - synthetic ${String(index + 1).padStart(2, '0')}`,
      description,
      reason: `Synthetic demonstration record: ${description.toLowerCase()}`,
      changeType,
      target,
      environment: 'production',
      tags: ['synthetic', 'production-demo'],
      currentValue: conditionField === 'replicaCount' ? '6' : 'enabled',
      previousValue: conditionField === 'replicaCount' ? '3' : 'disabled',
      owner: owner._id,
      requestedAt: schedule.requestedAt,
      expiresAt,
      closedAt: schedule.closedAt,
      status: schedule.status,
      riskLevel,
      closureReason: schedule.closureReason,
      rollbackInstructions: `Restore ${target} ${conditionField} to its baseline value ${JSON.stringify(baselineValue)}.`,
      revertCondition: { field: conditionField, expectedValue, baselineValue },
      verification: {
        attemptedAt: schedule.status === 'closed_verified' ? schedule.closedAt : null,
        verifiedAt: schedule.status === 'closed_verified' ? schedule.closedAt : null,
        verificationMethod: 'http_check',
        status: schedule.status === 'closed_verified' ? 'success' : 'pending',
        responseCode: schedule.status === 'closed_verified' ? 200 : null,
        responseBody: schedule.status === 'closed_verified'
          ? 'Synthetic historical evidence; not an actual live HTTP verification.'
          : undefined,
      },
      extensionRequests: extension ? [extension] : [],
      auditLog: events,
      createdAt: schedule.requestedAt,
      updatedAt: schedule.requestedAt,
    })
    changes.push(change)
  }
  return { changes, lead }
}

async function seedAuditHistory(changes) {
  for (const change of changes) {
    for (const event of change.auditLog) {
      if (!event.syntheticSeedId?.startsWith(seedPrefix)) continue
      await upsertSyntheticHistory(
        Audit,
        event.syntheticSeedId.slice(seedPrefix.length),
        {
          changeId: change._id,
          action: event.action,
          actor: event.actor,
          timestamp: event.timestamp,
          details: event.details,
        },
        'audit event',
      )
    }
  }
}

async function seedVerifications(changes, now) {
  for (let index = 0; index < 12; index += 1) {
    const change = changes[index + 24]
    const seedId = `phase6-${String(index + 25).padStart(3, '0')}`
    const expectedValue = change.revertCondition.expectedValue
    const failedTimestamp = addHours(change.closedAt, -2)
    const failureKind = ['condition mismatch', 'timeout', 'network failure'][index % 3]
    const failedVerification = {
      changeId: change._id,
      actor: change.owner,
      timestamp: failedTimestamp,
      expectedValue,
      actualObservedValue: failureKind === 'condition mismatch'
        ? typeof expectedValue === 'boolean' ? !expectedValue : expectedValue + 1
        : null,
      httpStatus: failureKind === 'condition mismatch' ? 200 : null,
      durationMs: failureKind === 'timeout' ? 5200 : failureKind === 'network failure' ? 90 : 240,
      passed: false,
      failureReason: `Synthetic historical ${failureKind}; not an actual live HTTP verification.`,
      executionMode: 'synthetic',
    }
    await upsertSyntheticHistory(
      Verification,
      `${seedId}-verification-failure`,
      failedVerification,
      'verification attempt',
    )
    await upsertSyntheticHistory(
      Verification,
      `${seedId}-verification-success`,
      {
        changeId: change._id,
        actor: change.owner,
        timestamp: change.closedAt,
        expectedValue,
        actualObservedValue: expectedValue,
        httpStatus: 200,
        durationMs: 180 + (index % 700),
        passed: true,
        executionMode: 'synthetic',
      },
      'verification attempt',
    )
    await upsertSyntheticHistory(
      Audit,
      `${seedId}-verification-failure-audit`,
      {
        changeId: change._id,
        action: 'verification_failed',
        actor: change.owner,
        timestamp: failedTimestamp,
        details: `Synthetic historical ${failureKind}; not an actual live HTTP verification.`,
      },
      'verification audit event',
    )
    await upsertSyntheticHistory(
      Audit,
      `${seedId}-verification-success-audit`,
      {
        changeId: change._id,
        action: 'verification_succeeded',
        actor: change.owner,
        timestamp: change.closedAt,
        details: 'Synthetic historical success; not an actual live HTTP verification.',
      },
      'verification audit event',
    )
  }

  const activeChange = changes[0]
  const activeFailureTimestamp = new Date(Math.min(now.getTime() - 30 * 60 * 1000, activeChange.expiresAt.getTime() - 1))
  await upsertSyntheticHistory(
    Verification,
    'phase6-001-verification-timeout',
    {
      changeId: activeChange._id,
      actor: activeChange.owner,
      timestamp: activeFailureTimestamp,
      expectedValue: activeChange.revertCondition.expectedValue,
      actualObservedValue: null,
      httpStatus: null,
      durationMs: 5200,
      passed: false,
      failureReason: 'Synthetic historical timeout; not an actual live HTTP verification.',
      executionMode: 'synthetic',
    },
    'verification attempt',
  )
  await upsertSyntheticHistory(
    Audit,
    'phase6-001-verification-timeout-audit',
    {
      changeId: activeChange._id,
      action: 'verification_failed',
      actor: activeChange.owner,
      timestamp: activeFailureTimestamp,
      details: 'Synthetic historical timeout; not an actual live HTTP verification.',
    },
    'verification audit event',
  )
}

async function getSeedCounts(seededUsers) {
  const ownerIds = seededUsers.map((user) => user._id)
  const serviceKeys = services.map((service) => service.key)
  const extensionCount = await Change.countDocuments({
    syntheticSeedId: { $regex: `^${seedPrefix}phase6-` },
    'extensionRequests.syntheticSeedId': { $regex: `^${seedPrefix}phase6-` },
  })
  return {
    users: await User.countDocuments({ _id: { $in: ownerIds }, synthetic: true }),
    services: await InfrastructureService.countDocuments({ key: { $in: serviceKeys }, synthetic: true }),
    demoStates: await DemoServiceState.countDocuments({ owner: { $in: ownerIds }, serviceKey: { $in: serviceKeys }, synthetic: true }),
    changes: await Change.countDocuments({ syntheticSeedId: { $regex: `^${seedPrefix}phase6-` }, synthetic: true }),
    extensionRequests: extensionCount,
    verifications: await Verification.countDocuments({ syntheticSeedId: { $regex: `^${seedPrefix}phase6-` }, synthetic: true }),
    auditEvents: await Audit.countDocuments({ syntheticSeedId: { $regex: `^${seedPrefix}phase6-` }, synthetic: true }),
  }
}

async function runProductionSeed() {
  const envFile = path.resolve(__dirname, '../.env.production')
  const loaded = dotenv.config({ path: envFile, override: true, quiet: true })
  if (loaded.error) {
    throw new Error('Could not read server/.env.production; copy the example and configure it locally.')
  }
  validateProductionSeedEnvironment(process.env)
  process.env.MONGODB_URI = process.env.MONGODB_PROD_URI
  mongoose.set('autoIndex', false)

  await connectDatabase()
  if (mongoose.connection.name !== expectedDatabase) {
    throw new Error(`Refusing to seed: connected database must be exactly ${expectedDatabase}.`)
  }
  await confirmProductionDatabase()

  const seededUsers = await seedUsers()
  await seedServices()
  await seedDemoStates(seededUsers)
  const { changes } = await seedChanges(seededUsers, new Date())
  await seedAuditHistory(changes)
  await seedVerifications(changes, new Date())

  const counts = await getSeedCounts(seededUsers)
  console.info(`Production synthetic seed complete for ${expectedDatabase}.`)
  console.info(`Seeded record counts: ${JSON.stringify(counts)}`)
}

if (require.main === module) {
  runProductionSeed()
    .catch((error) => {
      console.error(`Production seed failed: ${error.message}`)
      process.exitCode = 1
    })
    .finally(async () => {
      if (mongoose.connection.readyState !== 0) await mongoose.disconnect()
    })
}

module.exports = {
  expectedDatabase,
  validateProductionSeedEnvironment,
  isProductionDatabaseConfirmed,
  runProductionSeed,
}
