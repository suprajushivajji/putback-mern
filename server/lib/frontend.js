const fs = require('node:fs')
const path = require('node:path')
const express = require('express')

function mountClientApp(app, buildDirectory = path.resolve(__dirname, '../../client/dist')) {
  const indexFile = path.join(buildDirectory, 'index.html')
  if (!fs.existsSync(indexFile)) return false

  app.use(express.static(buildDirectory))
  app.use((req, res, next) => {
    if (
      req.method !== 'GET' ||
      req.path === '/api' ||
      req.path.startsWith('/api/') ||
      !req.accepts('html')
    ) {
      return next()
    }

    res.sendFile(indexFile, (error) => {
      if (error) next(error)
    })
  })

  return true
}

module.exports = mountClientApp
