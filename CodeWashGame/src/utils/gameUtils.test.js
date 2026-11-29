import { describe, expect, it } from 'vitest';
import {
    calculateDamage,
    calculateMobHealth,
    calculateXPReward,
    calculateXPToLevel,
    getEncounterType,
    getExpectedDifficulty,
    getMobForSkill
} from './gameUtils';

describe('encounter progression', () => {
    it('cycles through hostile mobs, minibosses, and bosses', () => {
        expect([1, 9, 11, 19, 21].map(getEncounterType)).toEqual([
            'hostile', 'hostile', 'hostile', 'hostile', 'hostile'
        ]);
        expect([10, 30].map(getEncounterType)).toEqual(['miniboss', 'miniboss']);
        expect([20, 40].map(getEncounterType)).toEqual(['boss', 'boss']);
    });

    it('unlocks difficulty every 20 levels and caps at seven', () => {
        expect([1, 20, 21, 40, 41, 141].map(getExpectedDifficulty)).toEqual([1, 1, 2, 2, 3, 7]);
    });

    it('keeps mobs at five hits of damage for each difficulty', () => {
        [1, 2, 4].forEach(difficulty => {
            expect(calculateMobHealth(difficulty)).toBe(calculateDamage(1, difficulty) * 5);
        });
    });
});

describe('skill mob selection', () => {
    it('uses the special cleaning chest at milestone levels', () => {
        expect(getMobForSkill({ id: 'cleaning' }, { level: 5 })).toBe('Shulker Box');
        expect(getMobForSkill({ id: 'cleaning' }, { level: 20 })).toBe('Ender Chest');
    });

    it('uses the configured encounter mob for skills', () => {
        expect(getMobForSkill({ id: 'reading' }, { level: 10, currentMiniboss: 'Test Miniboss' }))
            .toBe('Test Miniboss');
        expect(getMobForSkill({ id: 'math' }, { level: 20, currentBoss: 'Test Boss' }))
            .toBe('Test Boss');
        expect(getMobForSkill({ id: 'writing' }, { level: 1, writingMob: 'Bee' })).toBe('Bee');
    });
});

describe('experience progression', () => {
    it('preserves base rewards when no player level is supplied', () => {
        expect(calculateXPReward(1)).toBe(100);
        expect(calculateXPReward(2)).toBe(300);
        expect(calculateXPToLevel(2)).toBe(300);
    });

    it('matches one kill to one level at the expected difficulty', () => {
        expect(calculateXPReward(2, 21)).toBe(calculateXPToLevel(2, 21));
        expect(calculateXPReward(1, 21)).toBeLessThan(calculateXPToLevel(2, 21));
    });
});
