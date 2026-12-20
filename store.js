import { MongoClient } from 'mongodb';

export async function openStore(uri) {
  if (!uri) {
    const entries = new Map();
    const sweep = () => {
      for (const [key, entry] of entries) if (entry.expiresAt <= new Date()) entries.delete(key);
    };
    return {
      async get(id) { sweep(); return structuredClone(entries.get(id)); },
      async insert(entry) {
        sweep();
        if (entries.size >= 400) return false;
        entries.set(entry._id, structuredClone(entry));
        return true;
      },
      async save(entry, data) {
        const latest = entries.get(entry._id);
        if (!latest || latest.rev !== entry.rev || latest.expiresAt <= new Date()) return false;
        entries.set(entry._id, {...latest, rev: latest.rev + 1, data: structuredClone(data)});
        return true;
      },
      async ready() {},
      async close() {},
    };
  }

  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
    maxPoolSize: 10,
    timeoutMS: 5000,
    appName: 'EduViaDemo',
  });

  try {
    await client.connect();
    // The URI may be Atlas's standard template without a database name.
    const db = client.db('eduvia_demo');
    const demos = db.collection('workspaces');
    await demos.createIndex({expiresAt: 1}, {expireAfterSeconds: 0, name: 'remove_expired_demos'});
    return {
      get: (id) => demos.findOne({_id: id, expiresAt: {$gt: new Date()}}),
      async insert(entry) { await demos.insertOne(entry); return true; },
      async save(entry, data) {
        const result = await demos.updateOne(
          {_id: entry._id, rev: entry.rev, expiresAt: {$gt: new Date()}},
          {$set: {data}, $inc: {rev: 1}},
        );
        return result.modifiedCount === 1;
      },
      ready: () => db.command({ping: 1}, {timeoutMS: 2000}),
      close: () => client.close(),
    };
  } catch (error) {
    await client.close();
    throw error;
  }
}
