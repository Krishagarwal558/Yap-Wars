export class CooldownManager {
  constructor() {
    this.cooldowns = new Map();
  }

  check(scope, userId, seconds) {
    if (!seconds || seconds <= 0) {
      return { allowed: true, remainingSeconds: 0 };
    }

    const key = `${scope}:${userId}`;
    const now = Date.now();
    const expiresAt = this.cooldowns.get(key) ?? 0;

    if (expiresAt > now) {
      return {
        allowed: false,
        remainingSeconds: Math.ceil((expiresAt - now) / 1000)
      };
    }

    this.cooldowns.set(key, now + seconds * 1000);
    return { allowed: true, remainingSeconds: 0 };
  }
}
