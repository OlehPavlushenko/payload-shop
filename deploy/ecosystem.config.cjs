// pm2 process file for the shop (an alternative to deploy/shop.service): runs `pnpm start` on port 3000 in
// production and restarts it on failure. Start: pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup
module.exports = {
  apps: [
    {
      name: 'shop',
      cwd: '/srv/shop',
      script: 'pnpm',
      args: 'start',
      env: { NODE_ENV: 'production', PORT: '3000' },
      max_memory_restart: '1500M',
    },
  ],
}
