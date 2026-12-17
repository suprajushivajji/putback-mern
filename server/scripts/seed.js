const crypto = require('crypto')
const mongoose = require('mongoose')
const { connectDatabase } = require('../config/database')
const User = require('../models/User')
const InfrastructureService = require('../models/InfrastructureService')
const DemoServiceState = require('../models/DemoServiceState')
const Change = require('../models/Change')
const Verification = require('../models/Verification')
const Audit = require('../models/Audit')

const users = [
  { fullName: 'Avery Chen', email: 'avery.chen@putback.demo', role: 'team_lead' },
  { fullName: 'Jordan Patel', email: 'jordan.patel@putback.demo', role: 'engineer' },
  { fullName: 'Samira Khan', email: 'samira.khan@putback.demo', role: 'engineer' },
  { fullName: 'Taylor Brooks', email: 'taylor.brooks@putback.demo', role: 'engineer' },
]
const demoAccount = {
  fullName: 'PutBack Demo Engineer',
  email: 'demo@gmail.com',
  role: 'engineer',
}
const demoOwnedSeedIds = new Set([
  'phase6-001',
  'phase6-011',
  'phase6-017',
  'phase6-025',
  'phase6-037',
])

const services = [
  { name: 'API Gateway', key: 'api-gateway', target: 'api-gateway', description: 'Edge request routing, authentication forwarding and traffic controls', environment: 'production', criticality: 'critical', supportedVerificationTypes: ['debugEnabled', 'maintenanceEnabled', 'featureFlagEnabled', 'replicaCount'] },
  { name: 'Payment Service', key: 'payment-service', target: 'payment-service', description: 'Checkout authorization and payment capture workflows', environment: 'production', criticality: 'critical', supportedVerificationTypes: ['maintenanceEnabled', 'featureFlagEnabled', 'debugEnabled', 'replicaCount'] },
  { name: 'Notification Service', key: 'notification-service', target: 'notification-service', description: 'Email, SMS and in-product notification delivery', environment: 'production', criticality: 'high', supportedVerificationTypes: ['debugEnabled', 'featureFlagEnabled', 'replicaCount'] },
  { name: 'Worker Cluster', key: 'worker-cluster', target: 'worker-cluster', description: 'Asynchronous jobs for imports, exports and reconciliation', environment: 'production', criticality: 'high', supportedVerificationTypes: ['replicaCount', 'maintenanceEnabled', 'debugEnabled'] },
  { name: 'Analytics Service', key: 'analytics-service', target: 'analytics-service', description: 'Event ingestion and near-real-time analytics aggregation', environment: 'production', criticality: 'medium', supportedVerificationTypes: ['maintenanceEnabled', 'debugEnabled', 'featureFlagEnabled', 'replicaCount'] },
  { name: 'Authentication Service', key: 'authentication-service', target: 'authentication-service', description: 'Login, session and token validation infrastructure', environment: 'production', criticality: 'critical', supportedVerificationTypes: ['debugEnabled', 'maintenanceEnabled', 'featureFlagEnabled', 'replicaCount'] },
  { name: 'Reporting Service', key: 'reporting-service', target: 'reporting-service', description: 'Scheduled report generation and export delivery', environment: 'production', criticality: 'medium', supportedVerificationTypes: ['replicaCount', 'maintenanceEnabled', 'debugEnabled'] },
  { name: 'Cache Service', key: 'cache-service', target: 'cache-service', description: 'Shared application cache for sessions and frequently read records', environment: 'production', criticality: 'high', supportedVerificationTypes: ['maintenanceEnabled', 'replicaCount', 'debugEnabled'] },
]

const changeTemplates = [
  ['Enable API Gateway production debug logging', 'debug_logging', 'api-gateway', 'debugEnabled', false, 'Temporarily enable verbose routing diagnostics.', 'high'],
  ['Enable payment maintenance mode', 'maintenance_mode', 'payment-service', 'maintenanceEnabled', false, 'Pause payment mutations for reconciliation.', 'critical'],
  ['Activate checkout feature flag', 'feature_flag', 'payment-service', 'featureFlagEnabled', false, 'Roll out an alternate checkout flow.', 'high'],
  ['Increase worker replicas from three to six', 'server_replicas', 'worker-cluster', 'replicaCount', 3, 'Scale asynchronous workers for backlog reduction.', 'medium'],
  ['Enable authentication diagnostic logging', 'debug_logging', 'authentication-service', 'debugEnabled', false, 'Capture additional login diagnostics.', 'critical'],
  ['Temporarily activate analytics maintenance mode', 'maintenance_mode', 'analytics-service', 'maintenanceEnabled', false, 'Protect analytics ingestion during migration.', 'medium'],
  ['Increase reporting worker capacity', 'server_replicas', 'reporting-service', 'replicaCount', 3, 'Generate scheduled reports with additional capacity.', 'medium'],
  ['Enable notification feature flag', 'feature_flag', 'notification-service', 'featureFlagEnabled', false, 'Test batched notification delivery.', 'medium'],
  ['Enable cache diagnostic logging', 'debug_logging', 'cache-service', 'debugEnabled', false, 'Diagnose cache misses and eviction churn.', 'high'],
  ['Temporarily lower API replica count', 'server_replicas', 'api-gateway', 'replicaCount', 3, 'Reduce edge capacity during planned low traffic.', 'high'],
]

function addDays(date, days) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000)
}

function addHours(date, hours) {
  return new Date(date.getTime() + hours * 60 * 60 * 1000)
}

function getChangeSchedule(index, now) {
  if (index < 10) {
    const requestedAt = addDays(now, -(2 + (index % 5)))
    return {
      status: 'active',
      requestedAt,
      expiresAt: addDays(now, 2 + index),
      closedAt: null,
      closureReason: null,
    }
  }
  if (index < 16) {
    const requestedAt = addDays(now, -(1 + (index % 3)))
    return {
      status: 'active',
      requestedAt,
      expiresAt: addHours(now, 3 + ((index - 10) * 3)),
      closedAt: null,
      closureReason: null,
    }
  }
  if (index < 24) {
    return {
      status: 'overdue',
      requestedAt: addDays(now, -(12 + (index % 4))),
      expiresAt: addDays(now, -(8 - (index % 7))),
      closedAt: null,
      closureReason: null,
    }
  }
  if (index < 36) {
    const requestedAt = addDays(now, -(20 + (index % 10)))
    return {
      status: 'closed_verified',
      requestedAt,
      closedAt: addDays(requestedAt, 2 + (index % 4)),
      expiresAt: addDays(requestedAt, 5 + (index % 5)),
      closureReason: 'Verified revert observed; temporary change no longer active.',
    }
  }
  const requestedAt = addDays(now, -(18 + (index % 8)))
  return {
    status: 'closed_unverified',
    requestedAt,
    closedAt: addDays(requestedAt, 3 + (index % 3)),
    expiresAt: addDays(requestedAt, 5 + (index % 4)),
    closureReason: 'Lead manually closed after an approved operational rollback.',
  }
}

async function seed() {
  await connectDatabase()
  const expectedDatabase = process.env.SEED_DATABASE_NAME || 'PutBack'
  if (process.env.NODE_ENV !== 'development' || mongoose.connection.name !== expectedDatabase) {
    throw new Error(
      `Refusing to seed: expected NODE_ENV=development and database ${expectedDatabase}.`,
    )
  }
  const demoSeedPassword = process.env.DEMO_SEED_PASSWORD
  const demoAccountPassword = process.env.DEMO_ACCOUNT_PASSWORD
  if (
    demoSeedPassword &&
    (
      demoSeedPassword.length < 8 ||
      !/[A-Z]/.test(demoSeedPassword) ||
      !/[a-z]/.test(demoSeedPassword) ||
      !/[0-9]/.test(demoSeedPassword) ||
      !/[^A-Za-z0-9]/.test(demoSeedPassword)
    )
  ) {
    throw new Error('DEMO_SEED_PASSWORD must meet the application password policy.')
  }
  if (demoAccountPassword && demoAccountPassword.length > 128) {
    throw new Error('DEMO_ACCOUNT_PASSWORD must be no more than 128 characters.')
  }
  if (demoAccountPassword) {
    const existingDemoAccount = await User.findOne({ email: demoAccount.email })
    if (existingDemoAccount && !existingDemoAccount.synthetic) {
      throw new Error('Refusing to modify a non-synthetic account using the demo email.')
    }
  }
  const now = new Date()
  let createdUsers = 0
  const accountsToSeed = demoAccountPassword ? [...users, demoAccount] : users
  for (const seedUser of accountsToSeed) {
    const seedPassword = seedUser.email === demoAccount.email
      ? demoAccountPassword
      : demoSeedPassword || crypto.randomBytes(32).toString('base64url')
    const existing = await User.findOne({ email: seedUser.email })
    if (!existing) {
      await User.create({
        ...seedUser,
        synthetic: true,
        password: seedPassword,
      })
      createdUsers += 1
    } else {
      if (!existing.synthetic) {
        throw new Error(`Refusing to modify non-synthetic account ${seedUser.email}.`)
      }
      if (seedUser.email === demoAccount.email || demoSeedPassword) {
        existing.password = seedPassword
        await existing.save()
      }
    }
  }

  const lead = await User.findOne({ email: users[0].email })
  const engineers = await Promise.all(
    users.slice(1).map((seedUser) => User.findOne({ email: seedUser.email })),
  )
  const demoEngineer = demoAccountPassword
    ? await User.findOne({ email: demoAccount.email })
    : null
  if (!lead || engineers.some((engineer) => !engineer)) {
    throw new Error('Synthetic seed users could not be resolved')
  }
  if (demoAccountPassword && !demoEngineer) {
    throw new Error('The configured demo engineer account could not be resolved')
  }

  let createdServices = 0
  for (const seedService of services) {
    const healthUrl =
      `http://127.0.0.1:${Number(process.env.PORT) || 5000}/api/demo/internal/services/${seedService.key}/snapshot`
    const existing = await InfrastructureService.findOne({ key: seedService.key })
    if (!existing) {
      await InfrastructureService.create({
        ...seedService,
        healthUrl,
        active: true,
        synthetic: true,
        state: {
          debugEnabled: false,
          maintenanceEnabled: false,
          featureFlagEnabled: false,
          replicaCount: seedService.key === 'worker-cluster' ? 4 : 3,
        },
      })
      createdServices += 1
    } else {
      await InfrastructureService.updateOne(
        { _id: existing._id },
        {
          $set: {
            ...seedService,
            healthUrl,
            active: true,
            synthetic: true,
          },
        },
      )
    }
  }

  let createdDemoStates = 0
  for (const syntheticUser of [lead, ...engineers, ...(demoEngineer ? [demoEngineer] : [])]) {
    for (const seedService of services) {
      const replicaCount = seedService.key === 'worker-cluster' ? 4 : 3
      const result = await DemoServiceState.updateOne(
        { owner: syntheticUser._id, serviceKey: seedService.key },
        {
          $set: { synthetic: true },
          $setOnInsert: {
            owner: syntheticUser._id,
            serviceKey: seedService.key,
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
        },
        { upsert: true },
      )
      if (result.upsertedCount) createdDemoStates += 1
    }
  }
  await DemoServiceState.updateMany(
    {
      owner: {
        $in: [lead._id, ...engineers.map((engineer) => engineer._id), ...(demoEngineer ? [demoEngineer._id] : [])],
      },
    },
    { $set: { synthetic: true } },
  )

  let createdChanges = 0
  let createdAudit = 0
  let createdVerifications = 0
  let createdExtensions = 0

  for (let index = 0; index < 40; index += 1) {
    const seedId = `phase6-${String(index + 1).padStart(3, '0')}`
    const existing = await Change.findOne({ syntheticSeedId: seedId })
    if (existing) {
      if (demoEngineer && demoOwnedSeedIds.has(seedId) && String(existing.owner) !== String(demoEngineer._id)) {
        const assignmentAuditId = `${seedId}-demo-owner`
        existing.owner = demoEngineer._id
        if (!existing.auditLog.some((entry) => entry.syntheticSeedId === assignmentAuditId)) {
          const assignmentAudit = {
            syntheticSeedId: assignmentAuditId,
            action: 'change_updated',
            actor: lead._id,
            timestamp: now,
            details: 'Synthetic demonstration change assigned to the demo engineer account.',
            synthetic: true,
          }
          existing.auditLog.push(assignmentAudit)
          await Audit.updateOne(
            { syntheticSeedId: assignmentAuditId },
            { $setOnInsert: { changeId: existing._id, ...assignmentAudit } },
            { upsert: true },
          )
        }
        await existing.save()
      }
      continue
    }

    const template = changeTemplates[index % changeTemplates.length]
    const [title, changeType, target, conditionField, conditionBaseline, description, riskLevel] = template
    const owner = demoEngineer && demoOwnedSeedIds.has(seedId)
      ? demoEngineer
      : engineers[index % engineers.length]
    const { status, requestedAt, expiresAt, closedAt, closureReason } =
      getChangeSchedule(index, now)

    let expectedValue
    let baselineValue
    if (conditionField === 'replicaCount') {
      expectedValue = conditionBaseline
      baselineValue = conditionBaseline
    } else {
      expectedValue = false
      baselineValue = false
    }

    const change = await Change.create({
      title: `${title} - synthetic ${String(index + 1).padStart(2, '0')}`,
      description,
      reason: `Temporary, owner-approved change needed to address: ${description.toLowerCase()}`,
      changeType,
      target,
      currentValue: conditionField === 'replicaCount' ? '6' : 'enabled',
      previousValue: conditionField === 'replicaCount' ? '3' : 'disabled',
      owner: owner._id,
      requestedAt,
      expiresAt,
      closedAt,
      status,
      riskLevel,
      closureReason,
      synthetic: true,
      syntheticSeedId: seedId,
      rollbackInstructions: `Restore ${target} ${conditionField} to its baseline value ${JSON.stringify(baselineValue)}.`,
      revertCondition: {
        field: conditionField,
        expectedValue,
        baselineValue,
      },
      verification: {
        attemptedAt: status === 'closed_verified' ? closedAt : null,
        verifiedAt: status === 'closed_verified' ? closedAt : null,
        verificationMethod: 'http_check',
        status: status === 'closed_verified' ? 'success' : 'pending',
        responseCode: status === 'closed_verified' ? 200 : null,
      },
      auditLog: [],
      extensionRequests: [],
    })
    createdChanges += 1

    const creationAudit = {
      syntheticSeedId: `${seedId}-created`,
      action: 'created',
      actor: owner._id,
      timestamp: requestedAt,
      details: `Synthetic seed change created for ${target}.`,
      synthetic: true,
    }
    change.auditLog.push(creationAudit)

    await Audit.create({
      changeId: change._id,
      syntheticSeedId: creationAudit.syntheticSeedId,
      action: 'created',
      actor: owner._id,
      timestamp: requestedAt,
      details: creationAudit.details,
      synthetic: true,
    })
    createdAudit += 1

    const updateTime = addHours(requestedAt, 1)
    const updateAuditId = `${seedId}-metadata-update`
    change.auditLog.push({
      syntheticSeedId: updateAuditId,
      action: 'change_updated',
      actor: owner._id,
      timestamp: updateTime,
      details: 'Synthetic change metadata reviewed and rollback instructions confirmed.',
      synthetic: true,
    })
    await Audit.create({
      changeId: change._id,
      syntheticSeedId: updateAuditId,
      action: 'change_updated',
      actor: owner._id,
      timestamp: updateTime,
      details: 'Synthetic change metadata reviewed and rollback instructions confirmed.',
      synthetic: true,
    })
    createdAudit += 1

    if (status === 'closed_verified') {
      const failureTime = addHours(closedAt, -2)
      const successTime = closedAt
      change.auditLog.push(
        { syntheticSeedId: `${seedId}-verification_failed`, action: 'verification_failed', actor: owner._id, timestamp: failureTime, details: 'Synthetic failed condition check.', synthetic: true },
        { syntheticSeedId: `${seedId}-verification_succeeded`, action: 'verification_succeeded', actor: owner._id, timestamp: successTime, details: 'Synthetic successful revert evidence.', synthetic: true },
        { syntheticSeedId: `${seedId}-closed_verified`, action: 'closed_verified', actor: owner._id, timestamp: successTime, details: closureReason, synthetic: true },
      )
      for (const audit of change.auditLog.slice(1)) {
        await Audit.create({ changeId: change._id, syntheticSeedId: audit.syntheticSeedId, action: audit.action, actor: audit.actor, timestamp: audit.timestamp, details: audit.details, synthetic: true })
        createdAudit += 1
      }
    } else if (status === 'closed_unverified') {
      change.auditLog.push({
        syntheticSeedId: `${seedId}-closed-unverified`,
        action: 'closed_unverified',
        actor: lead._id,
        timestamp: closedAt,
        details: closureReason,
        synthetic: true,
      })
      await Audit.create({
        changeId: change._id,
        syntheticSeedId: `${seedId}-closed-unverified`,
        action: 'closed_unverified',
        actor: lead._id,
        timestamp: closedAt,
        details: closureReason,
        synthetic: true,
      })
      createdAudit += 1
    }
    await change.save()

    if (index < 8) {
      const state = index % 3
      const requestTime = addDays(requestedAt, 1)
      const statusForExtension = state === 0 ? 'pending' : state === 1 ? 'approved' : 'rejected'
      const newExpiresAt = addDays(expiresAt, 3)
      const extension = {
        syntheticSeedId: `${seedId}-extension`,
        requestedBy: owner._id,
        requestedAt: requestTime,
        newExpiresAt,
        reason: 'Additional operational validation time is required.',
        status: statusForExtension,
      }
      if (statusForExtension !== 'pending') {
        extension.approvedBy = lead._id
        extension.approvedAt = addHours(requestTime, 4)
        extension.notes =
          statusForExtension === 'approved'
            ? 'Approved for the stated validation window.'
            : 'Rejected because the change should be closed within the original window.'
      }
      change.extensionRequests.push(extension)
      if (statusForExtension === 'approved') {
        change.expiresAt = newExpiresAt
      }
      const auditAction =
        statusForExtension === 'pending'
          ? 'extension_requested'
          : statusForExtension === 'approved'
            ? 'extension_approved'
            : 'extension_rejected'
      change.auditLog.push({
        syntheticSeedId: `${seedId}-${auditAction}`,
        action: auditAction,
        actor: statusForExtension === 'pending' ? owner._id : lead._id,
        timestamp: statusForExtension === 'pending' ? requestTime : extension.approvedAt,
        details: extension.notes || extension.reason,
        synthetic: true,
      })
      await Audit.create({
        changeId: change._id,
        syntheticSeedId: `${seedId}-${auditAction}`,
        action: auditAction,
        actor: statusForExtension === 'pending' ? owner._id : lead._id,
        timestamp: statusForExtension === 'pending' ? requestTime : extension.approvedAt,
        details: extension.notes || extension.reason,
        synthetic: true,
      })
      await change.save()
      createdExtensions += 1
      createdAudit += 1
    }
  }

  for (let index = 0; index < 40; index += 1) {
    const seedId = `phase6-${String(index + 1).padStart(3, '0')}`
    const change = await Change.findOne({ syntheticSeedId: seedId })
    if (!change) continue
    const schedule = getChangeSchedule(index, now)
    const [title, changeType, target, conditionField, conditionBaseline, description, riskLevel] =
      changeTemplates[index % changeTemplates.length]
    const baseExpiry = schedule.expiresAt
    const extension = change.extensionRequests.find(
      (request) => request.syntheticSeedId === `${seedId}-extension`,
    )
    let extensionAuditTimestamp = null
    if (extension) {
      extension.requestedAt = addDays(schedule.requestedAt, 1)
      extension.newExpiresAt = addDays(baseExpiry, 3)
      if (extension.status !== 'pending') {
        extension.approvedAt = addHours(extension.requestedAt, 4)
        extensionAuditTimestamp = extension.approvedAt
      } else {
        extensionAuditTimestamp = extension.requestedAt
      }
    }

    change.title = `${title} - synthetic ${String(index + 1).padStart(2, '0')}`
    change.description = description
    change.reason = `Temporary, owner-approved change needed to address: ${description.toLowerCase()}`
    change.changeType = changeType
    change.target = target
    change.riskLevel = riskLevel
    change.synthetic = true
    change.requestedAt = schedule.requestedAt
    change.expiresAt =
      extension?.status === 'approved' ? extension.newExpiresAt : baseExpiry
    change.closedAt = schedule.closedAt
    change.status = schedule.status
    change.closureReason = schedule.closureReason
    change.revertCondition = {
      field: conditionField,
      expectedValue: conditionBaseline,
      baselineValue: conditionBaseline,
    }
    change.verification.attemptedAt =
      schedule.status === 'closed_verified' ? schedule.closedAt : null
    change.verification.verifiedAt =
      schedule.status === 'closed_verified' ? schedule.closedAt : null
    change.verification.status =
      schedule.status === 'closed_verified' ? 'success' : 'pending'
    change.verification.responseCode =
      schedule.status === 'closed_verified' ? 200 : null

    const auditTimes = {
      [`${seedId}-created`]: schedule.requestedAt,
      [`${seedId}-metadata-update`]: addHours(schedule.requestedAt, 1),
      [`${seedId}-verification_failed`]: schedule.closedAt
        ? addHours(schedule.closedAt, -2)
        : undefined,
      [`${seedId}-verification_succeeded`]: schedule.closedAt || undefined,
      [`${seedId}-closed_verified`]: schedule.closedAt || undefined,
      [`${seedId}-closed-unverified`]: schedule.closedAt || undefined,
    }
    if (extension) {
      const extensionAction =
        extension.status === 'pending'
          ? 'extension_requested'
          : extension.status === 'approved'
            ? 'extension_approved'
            : 'extension_rejected'
      auditTimes[`${seedId}-${extensionAction}`] = extensionAuditTimestamp
    }
    for (const audit of change.auditLog) {
      const timestamp = auditTimes[audit.syntheticSeedId]
      if (timestamp) audit.timestamp = timestamp
    }
    const metadataEvents = change.auditLog.filter(
      (audit) =>
        audit.synthetic &&
        audit.action === 'change_updated' &&
        (audit.syntheticSeedId === `${seedId}-metadata-update` ||
          audit.details === 'Synthetic change metadata reviewed and rollback instructions confirmed.'),
    )
    if (metadataEvents.length) {
      metadataEvents[0].syntheticSeedId = `${seedId}-metadata-update`
      metadataEvents[0].timestamp = addHours(schedule.requestedAt, 1)
      for (const duplicate of metadataEvents.slice(1)) {
        change.auditLog.pull(duplicate._id)
      }
    }
    await change.save()

    for (const [syntheticSeedId, timestamp] of Object.entries(auditTimes)) {
      if (timestamp) {
        await Audit.updateOne(
          { syntheticSeedId },
          { $set: { timestamp } },
        )
      }
    }
  }

  for (let index = 0; index < 40; index += 1) {
    const seedId = `phase6-${String(index + 1).padStart(3, '0')}`
    const change = await Change.findOne({ syntheticSeedId: seedId })
    if (!change) continue
    const auditId = `${seedId}-metadata-update`
    if (!(await Audit.findOne({ syntheticSeedId: auditId }))) {
      await Audit.create({
        changeId: change._id,
        syntheticSeedId: auditId,
        action: 'change_updated',
        actor: change.owner,
        timestamp: addHours(change.requestedAt, 1),
        details: 'Synthetic change metadata reviewed and rollback instructions confirmed.',
        synthetic: true,
      })
      createdAudit += 1
    }
    if (!change.auditLog.some((entry) => entry.syntheticSeedId === auditId)) {
      change.auditLog.push({
        syntheticSeedId: auditId,
        action: 'change_updated',
        actor: change.owner,
        timestamp: addHours(change.requestedAt, 1),
        details: 'Synthetic change metadata reviewed and rollback instructions confirmed.',
        synthetic: true,
      })
      await change.save()
    }
  }

  for (let index = 0; index < 25; index += 1) {
    const changeIndex = index % 36
    const seedId = `phase6-${String(changeIndex + 1).padStart(3, '0')}`
    const change = await Change.findOne({ syntheticSeedId: seedId })
    if (!change) continue
    const verificationSeedId = `${seedId}-verification-${String(index + 1).padStart(2, '0')}`
    let verification = await Verification.findOne({ syntheticSeedId: verificationSeedId })
    const isNewVerification = !verification
    if (!verification) verification = new Verification()

    let passed =
      change.status === 'closed_verified' || index % 5 !== 1
    let httpStatus = 200
    let failureReason = null
    let actualObservedValue = change.revertCondition.expectedValue
    if (!passed) {
      if (index % 10 === 6) {
        httpStatus = null
        failureReason = 'Synthetic timeout scenario: request exceeded 5 seconds.'
        actualObservedValue = null
      } else if (index % 10 === 1) {
        httpStatus = null
        failureReason = 'Synthetic network failure: connection could not be established.'
        actualObservedValue = null
      } else {
        httpStatus = 200
        failureReason = `Synthetic condition mismatch for ${change.revertCondition.field}.`
        actualObservedValue =
          typeof change.revertCondition.expectedValue === 'boolean'
            ? true
            : (change.revertCondition.expectedValue || 0) + 2
      }
    }
    const historicalTimestamp = addDays(change.requestedAt, 1 + (index % 4))
    const timestamp =
      change.status === 'closed_verified'
        ? change.closedAt
        : new Date(Math.min(historicalTimestamp.getTime(), now.getTime()))
    Object.assign(verification, {
      changeId: change._id,
      actor: change.owner,
      timestamp,
      expectedValue: change.revertCondition.expectedValue,
      actualObservedValue,
      httpStatus,
      durationMs: passed ? 180 + (index % 700) : 5200,
      passed,
      failureReason,
      synthetic: true,
      executionMode: 'synthetic',
      syntheticSeedId: verificationSeedId,
    })
    await verification.save()
    if (isNewVerification) createdVerifications += 1

    const auditId = `${verificationSeedId}-audit`
    const auditResult = await Audit.updateOne(
      { syntheticSeedId: auditId },
      {
        $set: {
          changeId: change._id,
          action: passed ? 'verification_succeeded' : 'verification_failed',
          actor: change.owner,
          timestamp,
          details: passed
            ? 'Synthetic successful verification evidence - not an actual live HTTP request.'
            : `${failureReason} Synthetic evidence - not an actual live HTTP request.`,
          synthetic: true,
        },
        $setOnInsert: { syntheticSeedId: auditId },
      },
      { upsert: true },
    )
    if (auditResult.upsertedCount) createdAudit += 1
  }

  for (let changeIndex = 24; changeIndex < 30; changeIndex += 1) {
    const seedId = `phase6-${String(changeIndex + 1).padStart(3, '0')}`
    const change = await Change.findOne({ syntheticSeedId: seedId })
    if (!change || change.status !== 'closed_verified') continue
    const failureId = `${seedId}-verification-retry-failure`
    const failureTime = addHours(change.closedAt, -1)
    const actualObservedValue =
      typeof change.revertCondition.expectedValue === 'boolean'
        ? !change.revertCondition.expectedValue
        : change.revertCondition.expectedValue + 1
    const failureResult = await Verification.updateOne(
      { syntheticSeedId: failureId },
      {
        $set: {
          changeId: change._id,
          actor: change.owner,
          timestamp: failureTime,
          expectedValue: change.revertCondition.expectedValue,
          actualObservedValue,
          httpStatus: 200,
          durationMs: 260,
          passed: false,
          failureReason: 'Synthetic condition mismatch before a later successful revert check.',
          synthetic: true,
          executionMode: 'synthetic',
        },
        $setOnInsert: { syntheticSeedId: failureId },
      },
      { upsert: true },
    )
    if (failureResult.upsertedCount) createdVerifications += 1
    const failureAuditId = `${failureId}-audit`
    const failureAuditResult = await Audit.updateOne(
      { syntheticSeedId: failureAuditId },
      {
        $set: {
          changeId: change._id,
          action: 'verification_failed',
          actor: change.owner,
          timestamp: failureTime,
          details: 'Synthetic failed verification followed by a successful verification. Not live HTTP evidence.',
          synthetic: true,
        },
        $setOnInsert: { syntheticSeedId: failureAuditId },
      },
      { upsert: true },
    )
    if (failureAuditResult.upsertedCount) createdAudit += 1

    const successId = `${seedId}-verification-retry-success`
    const successResult = await Verification.updateOne(
      { syntheticSeedId: successId },
      {
        $set: {
          changeId: change._id,
          actor: change.owner,
          timestamp: change.closedAt,
          expectedValue: change.revertCondition.expectedValue,
          actualObservedValue: change.revertCondition.expectedValue,
          httpStatus: 200,
          durationMs: 240,
          passed: true,
          failureReason: null,
          synthetic: true,
          executionMode: 'synthetic',
        },
        $setOnInsert: { syntheticSeedId: successId },
      },
      { upsert: true },
    )
    if (successResult.upsertedCount) createdVerifications += 1
    const successAuditId = `${successId}-audit`
    const successAuditResult = await Audit.updateOne(
      { syntheticSeedId: successAuditId },
      {
        $set: {
          changeId: change._id,
          action: 'verification_succeeded',
          actor: change.owner,
          timestamp: change.closedAt,
          details: 'Synthetic successful verification after a failed attempt. Not live HTTP evidence.',
          synthetic: true,
        },
        $setOnInsert: { syntheticSeedId: successAuditId },
      },
      { upsert: true },
    )
    if (successAuditResult.upsertedCount) createdAudit += 1
  }

  const counts = {
    users: await User.countDocuments(),
    syntheticUsers: await User.countDocuments({
      synthetic: true,
      email: {
        $in: [...users, ...(demoEngineer ? [demoAccount] : [])].map((seedUser) => seedUser.email),
      },
    }),
    services: await InfrastructureService.countDocuments(),
    activeServices: await InfrastructureService.countDocuments({ active: true }),
    syntheticServices: await InfrastructureService.countDocuments({ synthetic: true }),
    demoStates: await DemoServiceState.countDocuments(),
    syntheticDemoStates: await DemoServiceState.countDocuments({ synthetic: true }),
    changes: await Change.countDocuments(),
    syntheticChanges: await Change.countDocuments({ synthetic: true }),
    verifications: await Verification.countDocuments(),
    syntheticVerifications: await Verification.countDocuments({ synthetic: true }),
    audit: await Audit.countDocuments(),
    syntheticAudit: await Audit.countDocuments({ synthetic: true }),
  }

  console.info(
    `Seed complete: usersCreated=${createdUsers}, servicesCreated=${createdServices}, ` +
    `demoStatesCreated=${createdDemoStates}, changesCreated=${createdChanges}, ` +
    `extensionsCreated=${createdExtensions}, verificationsCreated=${createdVerifications}, ` +
    `auditCreated=${createdAudit}.`,
  )
  console.info(`Database totals: ${JSON.stringify(counts)}`)
  await mongoose.disconnect()
}

if (require.main === module) {
  require('dotenv').config({ quiet: true })
  seed().catch(async (error) => {
    console.error(`Seed failed: ${error.message}`)
    await mongoose.disconnect()
    process.exitCode = 1
  })
}

module.exports = { users, services, changeTemplates, getChangeSchedule, addDays, addHours }
