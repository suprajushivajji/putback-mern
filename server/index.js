require('dotenv').config()

const app = require('./app')
const { connectDatabase } = require('./config/database')

const port = Number(process.env.PORT) || 5000

async function startServer() {
  if (process.env.MONGODB_URI) {
    await connectDatabase()
    console.info('MongoDB connected.')
  } else {
    console.warn('MONGODB_URI is empty; starting API without database connectivity.')
  }

  app.listen(port, () => {
    console.info(`PutBack API listening on port ${port}.`)
  })
}

startServer().catch((error) => {
  console.error('Failed to start PutBack API:', error.message)
  process.exitCode = 1
})
