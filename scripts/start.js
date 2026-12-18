process.chdir('backend')
process.env.SERVE_WEB = '1'
process.env.PORT ||= '5173'
await import('../backend/src/server.js')
