export const DIFFICULTY_IDS = ["easy", "medium", "hard"];

const PROFILES = {
    easy: {
        label: "Easy",
        enemySpeed: 0.76,
        patrolSpeed: 0.84,
        detection: 0.76,
        fov: 0.46,
        hearing: 0.68,
        reactionTime: 1.15,
        loseSightTime: 5.4,
        searchTime: 8.5,
        unpredictability: 0.55,
        burstChance: 0.08,
        sprintSpeed: 5.15,
        staminaDrain: 0.72,
        staminaRecovery: 1.28,
        batteryDrain: 0.8,
        directorIntensity: 0.76,
        eventInterval: 1.24,
        assistance: 1.16
    },
    medium: {
        label: "Medium",
        enemySpeed: 1,
        patrolSpeed: 1,
        detection: 1,
        fov: 0.32,
        hearing: 1,
        reactionTime: 0.62,
        loseSightTime: 3.8,
        searchTime: 6,
        unpredictability: 1,
        burstChance: 0.16,
        sprintSpeed: 5.35,
        staminaDrain: 1,
        staminaRecovery: 1,
        batteryDrain: 1,
        directorIntensity: 1,
        eventInterval: 1,
        assistance: 1
    },
    hard: {
        label: "Hard",
        enemySpeed: 1.2,
        patrolSpeed: 1.1,
        detection: 1.16,
        fov: 0.2,
        hearing: 1.28,
        reactionTime: 0.34,
        loseSightTime: 3.1,
        searchTime: 7.5,
        unpredictability: 1.42,
        burstChance: 0.29,
        sprintSpeed: 5.55,
        staminaDrain: 1.14,
        staminaRecovery: 0.9,
        batteryDrain: 1.12,
        directorIntensity: 1.24,
        eventInterval: 0.78,
        assistance: 0.96
    }
};

export function normalizeDifficulty(value) {
    return DIFFICULTY_IDS.includes(value) ? value : "medium";
}

export function getDifficulty(value) {
    return PROFILES[normalizeDifficulty(value)];
}
