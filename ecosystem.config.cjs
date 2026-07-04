module.exports = {
  apps: [
    {
      name: 'cw-map-sorter',
      script: 'python3',
      args: '/home/user/webapp/web/server.py',
      cwd: '/home/user/webapp',
      env: {
        PYTHONPATH: '/home/user/webapp',
      },
      watch: false,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 5,
    }
  ]
};
