// pm2 process file for the shop (an alternative to deploy/shop.service): runs `pnpm start` on 127.0.0.1:3000 in
// production (only Caddy reaches it) and restarts it on failure. ONE instance only (no cluster mode): rate limits
// and the order queue live in the process's memory. Start: pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup
module.exports = {
  apps: [
    {
      name: 'shop',
      cwd: '/srv/shop',
      script: 'pnpm',
      args: 'start -H 127.0.0.1',
      instances: 1,
      env: { NODE_ENV: 'production', PORT: '3000', HOSTNAME: '127.0.0.1' },
      max_memory_restart: '1500M',
    },
  ],
}
