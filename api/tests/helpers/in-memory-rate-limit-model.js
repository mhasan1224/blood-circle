/**
 * Minimal in-memory stand-in for the two atomic findOneAndUpdate operations
 * used by the MongoDB fixed-window rate limiter.
 */
export const createInMemoryRateLimitModelMock = () => {
  const buckets = new Map();

  const findOneAndUpdate = async (filter, update, options = {}) => {
    const bucketKey = filter._id;
    const existingBucket = buckets.get(bucketKey);

    if (filter.resetAt?.$gt instanceof Date) {
      if (
        existingBucket &&
        existingBucket.resetAt.getTime() > filter.resetAt.$gt.getTime()
      ) {
        existingBucket.count += update.$inc.count;
        return { ...existingBucket };
      }

      return null;
    }

    if (filter.resetAt?.$lte instanceof Date) {
      if (
        existingBucket &&
        existingBucket.resetAt.getTime() <=
          filter.resetAt.$lte.getTime()
      ) {
        existingBucket.count = update.$set.count;
        existingBucket.resetAt = new Date(update.$set.resetAt);
        return { ...existingBucket };
      }

      if (!existingBucket && options.upsert) {
        const createdBucket = {
          _id: bucketKey,
          count: update.$set.count,
          resetAt: new Date(update.$set.resetAt),
        };
        buckets.set(bucketKey, createdBucket);
        return { ...createdBucket };
      }

      return null;
    }

    throw new Error("Unsupported rate-limit query in test model.");
  };

  return {
    buckets,
    findOneAndUpdate,
  };
};
