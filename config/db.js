const mongoose = require('mongoose');

let connectionPromise = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (connectionPromise) {
    return connectionPromise;
  }

  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/healthcare';
  connectionPromise = mongoose
    .connect(uri, {
      serverSelectionTimeoutMS: 5000, // Timeout after 5s instead of hanging indefinitely
    })
    .then((conn) => {
      console.log(`✅ MongoDB Connected successfully: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    })
    .catch((error) => {
      connectionPromise = null;
      console.error(`❌ MongoDB Connection Error: ${error.message}`);
      console.error(`💡 Tip: If using MongoDB Atlas, configure your MONGODB_URI in .env with your cluster string and whitelist IP 0.0.0.0/0.`);
      console.error(`💡 If using Local MongoDB, start the MongoDB service or mongod.`);
      return null;
    });

  return connectionPromise;
};

const isDbConnected = () => mongoose.connection.readyState === 1;

module.exports = { connectDB, isDbConnected };
