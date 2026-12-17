require('dotenv').config()

const app = require('./app')
const { connectDatabase } = require('./config/database')
const {
  validateRuntimeEnvironment,
  validateProductionDatabaseName,
} = require('./config/runtime')

const port = Number(process.env.PORT) || 5000

async function startServer() {
  validateRuntimeEnvironment(process.env)
  if (process.env.MONGODB_URI) {
    const database = await connectDatabase()
    validateProductionDatabaseName(process.env, database.name)
    console.info('MongoDB connected.')
  } else {
    console.warn('MONGODB_URI is empty; starting API without database connectivity.')
  }

  app.listen(port, '0.0.0.0', () => {
    console.info(`PutBack API listening on port ${port}.`)
  })
}

startServer().catch((error) => {
  console.error('Failed to start PutBack API:', error.message)
  process.exitCode = 1
})
