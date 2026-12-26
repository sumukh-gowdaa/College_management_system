const { seedDatabase } = require('./seed');

const result = seedDatabase({ force: true });
console.log('Database reset complete:', result.message);
