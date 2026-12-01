import { describe, it, expect, beforeEach } from 'vitest';
import { AITrainingStoryline } from '../../src/js/game/ai/AITrainingStoryline.js';

describe('AITrainingStoryline', () => {
    let aiStoryline;

    beforeEach(() => {
        aiStoryline = new AITrainingStoryline({ currentLocation: 'university' });
        aiStoryline.initializeUniversityLab();
    });

    const clusters = () => Object.values(aiStoryline.universityLab.computers);

    describe('startAITrainingProject()', () => {
        it('should reject when all GPU clusters are in use', () => {
            clusters().forEach(cluster => {
                cluster.inUse = true;
            });

            const result = aiStoryline.startAITrainingProject('language model');

            expect(result.success).toBe(false);
            expect(result.message).toContain('No GPU clusters available');
        });

        it('should start a project on an available cluster and mark it in use', () => {
            const result = aiStoryline.startAITrainingProject('language model');

            expect(result.success).toBe(true);
            expect(result.project.clusterId).toBe('gpu_cluster_1');
            expect(aiStoryline.universityLab.computers.gpu_cluster_1.inUse).toBe(true);
        });
    });

    describe('completeTrainingProject(projectId)', () => {
        it('should free the cluster used by the project', () => {
            const { project } = aiStoryline.startAITrainingProject('language model');

            const result = aiStoryline.completeTrainingProject(project.id);

            expect(result.success).toBe(true);
            expect(aiStoryline.universityLab.computers[project.clusterId].inUse).toBe(false);
        });

        it('should free the cluster for older saves that stored only the display name', () => {
            const { project } = aiStoryline.startAITrainingProject('language model');
            // Legacy shape: no cluster key, only the display name
            project.clusterId = undefined;
            project.cluster = 'GPU Cluster 1';

            aiStoryline.completeTrainingProject(project.id);

            expect(aiStoryline.universityLab.computers.gpu_cluster_1.inUse).toBe(false);
        });

        it('should not pay out twice when the same run is completed again', () => {
            const { project } = aiStoryline.startAITrainingProject('language model');
            aiStoryline.completeTrainingProject(project.id);

            const second = aiStoryline.completeTrainingProject(project.id);

            expect(second.success).toBe(false);
            expect(aiStoryline.modelsTrained).toHaveLength(1);
        });
    });

    it('should allow a new project to use a freed cluster', () => {
        const first = aiStoryline.startAITrainingProject('language model').project;
        aiStoryline.completeTrainingProject(first.id);

        const second = aiStoryline.startAITrainingProject('language model').project;

        expect(second.clusterId).toBe(first.clusterId);
        expect(aiStoryline.universityLab.computers[second.clusterId].inUse).toBe(true);
    });
});
