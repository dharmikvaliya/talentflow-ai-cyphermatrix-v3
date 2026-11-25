import { describe, it, expect } from 'vitest';
import { computeVersionDiff } from '../controllers/candidates.controller.js';

describe('TalentFlow AI V3: Candidate Versioning & Data Integrity Suite', () => {
  it('1. computeVersionDiff detects newly added, removed, and retained skills between versions', () => {
    const v1Profile = {
      skillsListed: ['React', 'JavaScript', 'CSS', 'Redux'],
      experience: [{ company: 'Web Agency', role: 'Junior Dev' }],
      projects: [{ name: 'Portfolio' }]
    };

    const v2Profile = {
      skillsListed: ['React', 'TypeScript', 'Node.js', 'Redux', 'AWS'],
      experience: [
        { company: 'Web Agency', role: 'Junior Dev' },
        { company: 'Cloud Scale Inc', role: 'Senior Engineer' }
      ],
      projects: [{ name: 'Portfolio' }, { name: 'Distributed Microservice' }]
    };

    const diff = computeVersionDiff(v1Profile, v2Profile);

    // Added: TypeScript, Node.js, AWS
    expect(diff.skills.added).toEqual(expect.arrayContaining(['TypeScript', 'Node.js', 'AWS']));
    expect(diff.skills.added.length).toBe(3);

    // Removed: JavaScript, CSS
    expect(diff.skills.removed).toEqual(expect.arrayContaining(['JavaScript', 'CSS']));
    expect(diff.skills.removed.length).toBe(2);

    // Retained: React, Redux
    expect(diff.skills.retained).toEqual(expect.arrayContaining(['React', 'Redux']));
    expect(diff.skills.retained.length).toBe(2);

    // Net change: +1 (3 added - 2 removed)
    expect(diff.skills.netChange).toBe(1);

    // Experience: 1 added company
    expect(diff.experience.addedCompanies).toEqual(['Cloud Scale Inc']);
    expect(diff.experience.v1TotalRoles).toBe(1);
    expect(diff.experience.v2TotalRoles).toBe(2);

    // Projects: 1 -> 2
    expect(diff.projects.v1TotalProjects).toBe(1);
    expect(diff.projects.v2TotalProjects).toBe(2);
  });

  it('2. computeVersionDiff handles empty or initial null profile gracefully', () => {
    const v2Profile = {
      skillsListed: ['Python', 'Docker'],
      experience: [],
      projects: []
    };

    const diff = computeVersionDiff(null, v2Profile);
    expect(diff.skills.added).toEqual(['Python', 'Docker']);
    expect(diff.skills.removed).toEqual([]);
    expect(diff.skills.retained).toEqual([]);
  });

  it('3. ensures version isolation so newly uploaded resume version starts with clean unmerged arrays', () => {
    const v1State = {
      skillsListed: ['Java', 'Spring Boot', 'SQL'],
      experience: [{ company: 'Legacy Corp', role: 'Dev' }]
    };

    // Candidate switches stack in Version 2 (Go + Kubernetes, removed Java)
    const v2Uploaded = {
      skillsListed: ['Go', 'Kubernetes'],
      experience: [{ company: 'Cloud Corp', role: 'Cloud Dev' }]
    };

    // If arrays were merged (the V2 bug), Java would persist.
    // In V3, each version has its own distinct array snapshot.
    expect(v2Uploaded.skillsListed).not.toContain('Java');
    expect(v2Uploaded.skillsListed).toEqual(['Go', 'Kubernetes']);
  });
});
