# TalentFlow AI V3: Database Architecture, Schemas & Isolation Guarantee

## 1. Multi-Tenant Database Isolation Policy

To guarantee complete separation between TalentFlow AI V2 and TalentFlow AI V3:
- **V2 Database Name**: `talentflow_cyphermatrix`
- **V3 Database Name**: `talentflow_cyphermatrix_v3`

### Mongoose Connection Strategy
Mongoose connects using `serverSelectionTimeoutMS: 5000` with the explicit database parameter:
```javascript
const targetDbName = (process.env.MONGODB_DB_NAME || 'talentflow_cyphermatrix_v3').trim();

await mongoose.connect(effectiveUri, {
  dbName: targetDbName,
  serverSelectionTimeoutMS: 5000
});
```
This configuration forces Mongoose to route all collections, queries, inserts, and indexes to `talentflow_cyphermatrix_v3`, overriding any default database specified in the connection string.

---

## 2. V3 Data Model Architecture

TalentFlow AI V3 upgrades the data model from flat unstructured candidate records to a normalized, versioned entity structure.

### 2.1 `Candidate` Model (`candidates` collection)
Represents the persistent identity of an applicant across multiple submissions or resume updates.

```javascript
{
  _id: ObjectId,
  candidateCode: String,        // Unique human-readable code e.g. "CAN-8F2A1"
  fullName: String,             // Canonical candidate name
  primaryEmail: String,         // Indexed for duplicate/version detection
  phone: String,
  totalVersions: Number,        // Number of uploaded resume versions
  activeVersionId: ObjectId,    // Points to the latest or selected ResumeVersion
  tags: [String],               // e.g. ["senior", "shortlisted", "flagged"]
  notes: [                      // Recruiter notes
    {
      recruiterId: String,
      text: String,
      createdAt: Date
    }
  ],
  createdAt: Date,
  updatedAt: Date
}
```
**Indexes**:
- `{ primaryEmail: 1 }` (sparse index for matching re-applications)
- `{ candidateCode: 1 }` (unique)
- `{ createdAt: -1 }`

---

### 2.2 `ResumeVersion` Model (`resume_versions` collection)
Represents an immutable snapshot of an uploaded resume document and its parsed representations.

```javascript
{
  _id: ObjectId,
  candidateId: ObjectId,        // Ref: 'Candidate'
  versionNumber: Number,        // e.g. 1, 2, 3
  fileName: String,             // e.g. "Dharmik_Valiya_Resume_2026.pdf"
  fileSize: Number,             // in bytes
  fileHash: String,             // SHA-256 hash for deduplication
  pageCount: Number,
  charCount: Number,
  rawText: String,              // Extracted plain text
  parsedProfile: {
    name: String,
    email: String,
    phone: String,
    links: [String],
    summary: String,
    education: [{ institution: String, degree: String, field: String, startYear: String, endYear: String, grade: String }],
    experience: [{ company: String, role: String, startDate: String, endDate: String, description: String, highlights: [String] }],
    projects: [{ name: String, description: String, technologies: [String], highlights: [String] }],
    skillsListed: [String],
    achievements: [String]
  },
  strategyApplied: String,      // 'new_version' | 'replace' | 'initial'
  status: String,               // 'active' | 'archived' | 'superseded'
  createdAt: Date
}
```
**Indexes**:
- `{ candidateId: 1, versionNumber: -1 }` (compound index for fast version lookups)
- `{ fileHash: 1 }` (instant duplicate file detection)

---

### 2.3 `WorkflowRun` Model (`workflow_runs` collection)
Represents a specific recruitment analysis run of a candidate against a job description.

```javascript
{
  _id: ObjectId,
  candidateId: ObjectId,        // Ref: 'Candidate'
  resumeVersionId: ObjectId,    // Ref: 'ResumeVersion'
  jobDescription: String,
  jobDescriptionHash: String,   // SHA-256 for JD caching & comparison
  status: String,               // 'pending' | 'running' | 'completed' | 'failed'
  executionMode: String,        // 'parallel_dag' | 'sequential_fallback'
  stages: [
    {
      key: String,              // e.g. 'resumeParser', 'skillsAnalysis', etc.
      name: String,
      status: String,           // 'pending' | 'running' | 'success' | 'failed' | 'skipped'
      branch: String,           // 'root' | 'parallel_branch_a' | 'parallel_branch_b' | 'sequential'
      startedAt: Date,
      endedAt: Date,
      durationMs: Number,
      inputSummary: String,
      output: Mixed,
      retries: Number,
      error: String,
      provider: String,
      model: String,
      fallbackUsed: Boolean
    }
  ],
  resumeIntegrity: Mixed,
  finalReport: Mixed,
  isTrialRun: Boolean,          // True if executed by an unauthenticated sandbox user
  clientIp: String,
  createdAt: Date,
  updatedAt: Date
}
```
**Indexes**:
- `{ candidateId: 1, createdAt: -1 }`
- `{ resumeVersionId: 1 }`
- `{ status: 1 }`
- `{ createdAt: -1 }`

---

## 3. Database Verification & Cross-Collection Safety Proof

To confirm that writes in V3 never bleed into V2:
1. Connecting to `MONGODB_DB_NAME=talentflow_cyphermatrix_v3`.
2. Inspecting `mongoose.connection.name` confirms `talentflow_cyphermatrix_v3`.
3. Verifying that all collections are created strictly in the v3 namespace.
4. Ensuring V2 database `talentflow_cyphermatrix` has zero modified documents during V3 execution.
