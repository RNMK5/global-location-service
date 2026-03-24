// Runs before each test file — sets env vars before any module is imported
process.env.PORT = '3001';
process.env.MONGO_URI = 'mongodb://localhost:27017/global_location_test';
