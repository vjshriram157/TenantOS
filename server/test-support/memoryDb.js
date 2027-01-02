// A tiny in-memory stand-in for MongoDB, so tests need no database and can never
// touch a real one. It replaces the driver calls underneath Mongoose, so the
// app's own queries, casting and validation still run.
//
// It supports only what the app uses, and throws on anything else rather than
// quietly returning a wrong result.
//
// Kept outside test/, because "node --test" runs every file in there.
const mongoose = require('mongoose');

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;

// Makes ids and dates comparable by value. As in MongoDB, missing equals null.
function comparable(value) {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) return value.getTime();
  if (value instanceof mongoose.Types.ObjectId) return value.toString();
  return value;
}

const readPath = (doc, path) => path.split('.').reduce((value, key) => value?.[key], doc);

function writePath(doc, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  let target = doc;
  for (const key of keys) target = target[key] ??= {};
  target[last] = value;
}

const OPERATORS = {
  $eq: (actual, expected) => comparable(actual) === comparable(expected),
  $gt: (actual, expected) =>
    comparable(actual) !== null && comparable(actual) > comparable(expected),
};

function matchesValue(actual, condition) {
  if (!isPlainObject(condition)) return OPERATORS.$eq(actual, condition);
  return Object.entries(condition).every(([name, expected]) => {
    if (!OPERATORS[name]) throw new Error(`memoryDb does not support ${name}`);
    return OPERATORS[name](actual, expected);
  });
}

function matches(doc, filter) {
  return Object.entries(filter).every(([key, condition]) => {
    if (key === '$or') return condition.some((part) => matches(doc, part));
    if (key.startsWith('$')) throw new Error(`memoryDb does not support ${key}`);
    return matchesValue(readPath(doc, key), condition);
  });
}

function applyUpdate(doc, update) {
  for (const [operator, changes] of Object.entries(update)) {
    if (operator === '$setOnInsert') continue; // Only matters for upserts.
    if (operator !== '$set') throw new Error(`memoryDb does not support ${operator}`);
    for (const [path, value] of Object.entries(changes)) writePath(doc, path, value);
  }
}

function sortDocs(docs, sort) {
  const fields = sort instanceof Map ? [...sort] : Object.entries(sort ?? {});
  return docs.sort((a, b) => {
    for (const [path, direction] of fields) {
      const [left, right] = [comparable(readPath(a, path)), comparable(readPath(b, path))];
      if (left !== right) return (left < right ? -1 : 1) * Number(direction);
    }
    return 0;
  });
}

function installOn(model) {
  let docs = [];
  const copy = (doc) => (doc ? mongoose.mongo.BSON.deserialize(mongoose.mongo.BSON.serialize(doc)) : null);
  const find = (filter) => docs.filter((doc) => matches(doc, filter));

  const uniqueKeys = [
    ['_id'],
    ...model.schema
      .indexes()
      .filter(([, options]) => options.unique)
      .map(([fields]) => Object.keys(fields)),
  ];
  const isSame = (a, b, keys) =>
    keys.every((key) => comparable(readPath(a, key)) === comparable(readPath(b, key)));

  Object.assign(model.collection, {
    async insertOne(doc) {
      if (uniqueKeys.some((keys) => docs.some((other) => isSame(doc, other, keys)))) {
        throw Object.assign(new Error('E11000 duplicate key error'), { code: 11000 });
      }
      docs.push(copy(doc));
      return { acknowledged: true, insertedId: doc._id };
    },
    async findOne(filter) {
      return copy(find(filter)[0]);
    },
    find(filter, options) {
      const found = sortDocs(find(filter), options?.sort).map(copy);
      return { toArray: async () => found };
    },
    async countDocuments(filter) {
      return find(filter).length;
    },
    async updateOne(filter, update) {
      const [doc] = find(filter);
      if (doc) applyUpdate(doc, update);
      const count = doc ? 1 : 0;
      return { acknowledged: true, matchedCount: count, modifiedCount: count };
    },
    async updateMany(filter, update) {
      const found = find(filter);
      found.forEach((doc) => applyUpdate(doc, update));
      const count = found.length;
      return { acknowledged: true, matchedCount: count, modifiedCount: count };
    },
    async findOneAndUpdate(filter, update, options) {
      const [doc] = find(filter);
      if (!doc) return null;
      const before = copy(doc);
      applyUpdate(doc, update);
      return options?.returnDocument === 'after' ? copy(doc) : before;
    },
    async findOneAndDelete(filter) {
      const [doc] = find(filter);
      docs = docs.filter((other) => other !== doc);
      return copy(doc);
    },
    async deleteOne(filter) {
      const [doc] = find(filter);
      docs = docs.filter((other) => other !== doc);
      return { acknowledged: true, deletedCount: doc ? 1 : 0 };
    },
    async deleteMany(filter) {
      const found = new Set(find(filter));
      docs = docs.filter((doc) => !found.has(doc));
      return { acknowledged: true, deletedCount: found.size };
    },
  });
}

// Call after the app is loaded, so that every model exists.
function useMemoryDb() {
  if (mongoose.connection.readyState !== 0) {
    throw new Error('Refusing to run: Mongoose is connected to a real database.');
  }
  Object.values(mongoose.models).forEach(installOn);
}

module.exports = { useMemoryDb };
