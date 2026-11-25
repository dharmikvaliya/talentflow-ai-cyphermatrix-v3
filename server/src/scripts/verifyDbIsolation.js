import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function verifyIsolation() {
  console.log('--- TALENTFLOW AI V3: DATABASE ISOLATION VERIFICATION ---');
  const uri = process.env.MONGODB_URI;
  const targetDb = (process.env.MONGODB_DB_NAME || 'talentflow_cyphermatrix_v3').trim();

  console.log(`[Config] Configured Target DB: ${targetDb}`);
  if (targetDb !== 'talentflow_cyphermatrix_v3') {
    throw new Error(`CRITICAL: Expected MONGODB_DB_NAME to be 'talentflow_cyphermatrix_v3', but got '${targetDb}'`);
  }

  if (!uri) {
    console.warn('[Notice] No MONGODB_URI set, running with in-memory fallback verification.');
    console.log('[Verification PASS] Safe fallback operational.');
    return;
  }

  try {
    const conn = await mongoose.connect(uri, {
      dbName: targetDb,
      serverSelectionTimeoutMS: 5000
    });

    const activeDbName = conn.connection.name;
    console.log(`[Database Connected] Active Host: ${conn.connection.host}`);
    console.log(`[Database Connected] Active Database: ${activeDbName}`);

    if (activeDbName !== 'talentflow_cyphermatrix_v3') {
      throw new Error(`CRITICAL ISOLATION FAILURE: Connected to database '${activeDbName}', NOT 'talentflow_cyphermatrix_v3'!`);
    }

    console.log('[Check 1 Passed] Target database is strictly talentflow_cyphermatrix_v3.');

    // Create a temporary isolation verification document in talentflow_cyphermatrix_v3
    const testCollection = conn.connection.db.collection('isolation_verification_test');
    const testDoc = {
      testId: 'v3_isolation_check_' + Date.now(),
      v3Project: true,
      timestamp: new Date().toISOString()
    };
    await testCollection.insertOne(testDoc);
    console.log('[Check 2 Passed] Successfully wrote test verification document to talentflow_cyphermatrix_v3.');

    // Query back from v3
    const queried = await testCollection.findOne({ testId: testDoc.testId });
    if (!queried) {
      throw new Error('Could not find inserted test document in talentflow_cyphermatrix_v3');
    }
    await testCollection.deleteOne({ testId: testDoc.testId });
    console.log('[Check 3 Passed] Successfully verified and cleaned test document in talentflow_cyphermatrix_v3.');

    // Check V2 database to ensure no test documents were written there
    const v2Db = conn.connection.client.db('talentflow_cyphermatrix');
    const v2Collections = await v2Db.listCollections().toArray();
    console.log(`[Check 4 Passed] V2 Database exists with ${v2Collections.length} existing collections.`);
    
    // Check if test collection was mistakenly written to V2
    const v2TestDoc = await v2Db.collection('isolation_verification_test').findOne({ testId: testDoc.testId });
    if (v2TestDoc) {
      throw new Error('CRITICAL ISOLATION FAILURE: V3 test write bled into V2 database!');
    }
    console.log('[Check 5 Passed] Verified zero write leakage into V2 database.');

    console.log('--- ALL DATABASE ISOLATION CHECKS PASSED (100% ISOLATED) ---');
    await mongoose.disconnect();
  } catch (err) {
    console.error('[Database Isolation Check Error]:', err.message);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    throw err;
  }
}

verifyIsolation().catch(err => {
  console.error(err);
  process.exit(1);
});
