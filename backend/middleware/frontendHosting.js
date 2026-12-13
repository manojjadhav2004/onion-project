const express = require('express');
const path = require('path');

function addFrontendHosting(app, frontendDirectory) {
  const indexPath = path.join(frontendDirectory, 'index.html');

  app.use(express.static(frontendDirectory));
  app.get('*', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) return next();
    if (path.extname(req.path) || !req.accepts('html')) return next();

    res.sendFile(indexPath, (error) => {
      if (error) next(error);
    });
  });
}

module.exports = { addFrontendHosting };
