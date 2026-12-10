/**
 * Frog Hop - progress
 *
 * Stars per level, the last level played, and each level's blocks, kept in
 * localStorage. Storage can be unavailable (private browsing): everything
 * still works, it just isn't remembered.
 */

const FrogProgress = (function () {
  "use strict";

  const KEY = "frog.progress";
  const workspaceKey = (levelId) => `frog_level_${levelId}`;

  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || "{}");
      return { stars: data.stars || {}, last: data.last || null, seen: data.seen || {} };
    } catch (e) {
      return { stars: {}, last: null, seen: {} };
    }
  }

  function write(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) {
      // Not remembered; fine
    }
  }

  return {
    /** Best stars earned on a level (0 if not solved). */
    stars(levelId) {
      return read().stars[levelId] || 0;
    },

    /** Keep the best star count for a level. @returns {boolean} true if it improved */
    record(levelId, stars) {
      const data = read();
      const before = data.stars[levelId] || 0;
      if (stars > before) {
        data.stars[levelId] = stars;
        write(data);
        return true;
      }
      return false;
    },

    totalStars() {
      return Object.values(read().stars).reduce((a, b) => a + b, 0);
    },

    /** Has the student already seen this level's instructions? */
    seenInstructions(levelId) {
      return !!read().seen[levelId];
    },

    markInstructionsSeen(levelId) {
      const data = read();
      data.seen[levelId] = true;
      write(data);
    },

    lastLevel() {
      return read().last;
    },

    setLastLevel(levelId) {
      const data = read();
      data.last = levelId;
      write(data);
    },

    saveWorkspace(levelId, json) {
      try {
        localStorage.setItem(workspaceKey(levelId), JSON.stringify(json));
      } catch (e) {
        // Not remembered; fine
      }
    },

    loadWorkspace(levelId) {
      try {
        const raw = localStorage.getItem(workspaceKey(levelId));
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    },

    clearWorkspace(levelId) {
      try {
        localStorage.removeItem(workspaceKey(levelId));
      } catch (e) {
        // Nothing to clear
      }
    },

    /** Forget all stars and saved blocks. */
    resetAll() {
      try {
        Object.keys(localStorage)
          .filter((k) => k === KEY || k.startsWith("frog_level_"))
          .forEach((k) => localStorage.removeItem(k));
      } catch (e) {
        // Nothing to clear
      }
    },
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = FrogProgress;
}
