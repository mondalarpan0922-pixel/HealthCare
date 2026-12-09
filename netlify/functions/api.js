const serverless = require('serverless-http');
const app = require('../../server');
const { connectDB } = require('../../config/db');

const serverlessHandler = serverless(app, {
  request: (req) => {
    if (req.url && req.url.startsWith('/.netlify/functions/api')) {
      const rest = req.url.slice('/.netlify/functions/api'.length);
      req.url = '/api' + (rest || '');
    }
  },
});

exports.handler = async (event, context) => {
  context.callbackWaitsForEmptyEventLoop = false;
  await connectDB();
  return serverlessHandler(event, context);
};
