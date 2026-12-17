# PutBack Security Documentation

## Security Overview

PutBack implements defense-in-depth security practices to protect infrastructure change data and prevent common vulnerabilities. All core functionality works without paid APIs.

---

## Authentication & Authorization

### JWT Implementation

- **Algorithm**: HS256 (HMAC SHA-256)
- **Secret**: 256-bit key from environment variable (`JWT_SECRET`)
- **Access Token Expiry**: 15 minutes
- **Refresh Token Expiry**: 7 days (optional, stored in httpOnly cookie)
- **Token Claims**: `userId`, `email`, `role`, `iat`, `exp`

### Password Security

- **Hashing**: bcrypt with 12+ rounds
- **Minimum Length**: 8 characters
- **Complexity**: At least 1 uppercase, 1 lowercase, 1 number, 1 special character
- **Storage**: Only bcrypt hash stored; never plain text or encrypted

### Role-Based Access Control (RBAC)

| Action | Engineer | Team Lead |
|--------|----------|-----------|
| Create change | ✓ Own | ✓ Any |
| View changes | ✓ Own | ✓ All |
| Edit change | ✓ Own | ✓ Any |
| Delete change | ✗ | ✓ Any |
| Trigger verification | ✓ Own | ✓ Any |
| Request extension | ✓ Own | ✓ Any |
| Approve extension | ✗ | ✓ |
| Manual close | ✓ Own | ✓ Any |
| View audit log | ✓ Own changes | ✓ All |
| View analytics | ✗ | ✓ |

### Middleware Chain

```javascript
// Applied in order
app.use(helmet());                    // Security headers
app.use(cors(corsOptions));           // Origin restriction
app.use(rateLimiter);                 // Per-IP/user limits
app.use(express.json({ limit: '10kb' }));  // Body size limit
app.use(sanitizeInput);               // XSS prevention
app.use('/api', requireAuth);         // JWT validation
app.use('/api/changes', requireEngineerOrLead);  // Role check
app.use('/api/changes/:id', changeOwnerCheck);   // Ownership check
```

---

## Input Validation

### Zod Schemas

All incoming data validated at route level with Zod schemas:

```typescript
// Example: Change creation schema
const createChangeSchema = z.object({
  title: z.string().min(3).max(100),
  description: z.string().max(500).optional(),
  changeType: z.enum(['debug_logging', 'maintenance_mode', 'feature_flag', 'server_replicas', 'other']),
  target: z.string().min(1).max(100).regex(/^[a-zA-Z0-9\-_.]+$/),
  currentValue: z.string().min(1).max(200),
  previousValue: z.string().min(1).max(200),
  expiresAt: z.string().datetime({ offset: true }),
  rollbackInstructions: z.string().max(1000).optional()
});
```

### Validation Rules

| Field | Validation |
|-------|------------|
| Email | RFC 5322 format, unique |
| Password | 8+ chars, complexity, bcrypt |
| Strings | Max length limits, no control characters |
| Enums | Whitelist only |
| Dates | ISO 8601, future dates for expiry |
| IDs | Valid ObjectId format |

### Sanitization

- HTML/JS sanitization via DOMPurify on text fields
- SQL injection prevention: Mongoose parameterized queries
- No eval/Function constructor usage

---

## SSRF Prevention (Critical)

### Server-Controlled Verification Targets

**The #1 security requirement**: Client NEVER supplies verification URLs.

```javascript
// Server allowlist (from environment)
const VERIFICATION_ALLOWLIST = {
  'production-web-01': 'https://prod-web-01.internal/health',
  'staging-db': 'https://staging-db.internal/config',
  'feature-flag-service': 'https://flags.internal/status'
};

// Verification endpoint
app.post('/api/changes/:id/verify', async (req, res) => {
  const change = await Change.findById(req.params.id);
  
  // Lookup target from SERVER allowlist only
  const verifyUrl = VERIFICATION_ALLOWLIST[change.target];
  if (!verifyUrl) {
    return res.status(400).json({ error: 'Unknown verification target' });
  }
  
  // Perform safe HTTP request
  const result = await safeHttpCheck(verifyUrl, change.currentValue);
  // ...
});
```

### HTTP Request Safety

| Protection | Implementation |
|------------|----------------|
| Timeout | 5 seconds (AbortController) |
| Redirects | Max 3, same-origin only |
| DNS Rebinding | Resolve once, validate IP against allowlist |
| IP Allowlist | Private CIDR blocks only (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16) |
| Response Size | Max 1MB |
| Headers | No custom headers from client |
| TLS | Verify certificates (reject self-signed in prod) |

### Client-Side Enforcement

- Frontend only sends `changeId` to verification endpoint
- Target selection happens server-side
- No URL inputs in UI for verification

---

## Security Headers (Helmet)

```javascript
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://api.openrouter.ai"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"]
    }
  },
  crossOriginEmbedderPolicy: true,
  crossOriginOpenerPolicy: true,
  crossOriginResourcePolicy: { policy: "same-site" },
  dnsPrefetchControl: { allow: false },
  frameguard: { action: "deny" },
  hidePoweredBy: true,
  hsts: { maxAge: 31536000, includeSubDomains: true },
  ieNoOpen: true,
  noSniff: true,
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  xssFilter: true
}));
```

---

## CORS Configuration

```javascript
const corsOptions = {
  origin: process.env.CLIENT_URL,  // Single origin only
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400  // 24 hours
};
```

---

## Rate Limiting

```javascript
// Per-IP rate limiter
const rateLimiter = rateLimit({
  windowMs: 60 * 1000,  // 1 minute
  max: 100,             // 100 requests per window
  message: { error: 'Too many requests' },
  standardHeaders: true,
  legacyHeaders: false
});

// Stricter limits on sensitive endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 10,
  skipSuccessfulRequests: true
});

const verificationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  keyGenerator: (req) => req.user?.id || req.ip
});
```

---

## Error Handling

### Centralized Error Handler

```javascript
app.use((err, req, res, next) => {
  // Log full error internally
  logger.error(err, { path: req.path, user: req.user?.id });
  
  // Never expose stack traces in production
  const isDev = process.env.NODE_ENV === 'development';
  
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: err.errors.map(e => ({
          field: e.path.join('.'),
          message: e.message
        }))
      }
    });
  }
  
  if (err.name === 'UnauthorizedError') {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' }
    });
  }
  
  // Generic error
  res.status(err.status || 500).json({
    success: false,
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: isDev ? err.message : 'Internal server error'
    }
  });
});
```

---

## Environment Variable Management

### Required Server Variables

```env
# .env (never committed)
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/putback
JWT_SECRET=32-byte-base64-encoded-secret
JWT_EXPIRY=15m
REFRESH_SECRET=32-byte-base64-encoded-secret
CLIENT_URL=https://putback.vercel.app
VERIFICATION_ALLOWLIST=production-web-01:https://prod.internal/health,staging-db:https://staging.internal/config
VERIFICATION_TIMEOUT_MS=5000
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=100
```

### Client Variables

```env
# .env (committed as .env.example without values)
VITE_API_URL=https://putback-api.onrender.com/api
VITE_OPENROUTER_API_KEY=  # Optional, for AI features
```

### Secrets Rotation

- JWT secrets rotated quarterly
- MongoDB password rotated per Atlas policy
- OpenRouter key rotated if compromised

---

## Database Security

### Mongoose Security Practices

```javascript
// Never return password in queries
UserSchema.methods.toJSON = function() {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

// Projection on all queries
const changes = await Change.find(query)
  .select('-verification.responseBody')  // Redact sensitive response data
  .populate('owner', 'fullName email role');

// Validate ObjectIds
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
```

### Indexes for Security

```javascript
// Prevent duplicate emails
UserSchema.index({ email: 1 }, { unique: true });

// Optimize ownership queries
ChangeSchema.index({ owner: 1, status: 1 });

// TTL index for audit logs (optional, 1 year)
AuditSchema.index({ timestamp: 1 }, { expireAfterSeconds: 31536000 });
```

---

## Audit Logging

All state changes logged with actor:

```javascript
const auditActions = [
  'created', 'status_changed', 'verified', 
  'rolled_back', 'closed', 
  'extension_requested', 'extension_approved'
];

function logAudit(changeId, action, actorId, details) {
  return Audit.create({
    changeId,
    action,
    actor: actorId,
    timestamp: new Date(),
    details
  });
}
```

---

## OpenRouter AI Security (Optional)

### API Key Management

- Stored in environment variable only
- Never logged or exposed to client
- Requests proxied through backend

### Request Validation

```javascript
const aiRiskSchema = z.object({
  changeId: z.string().regex(/^[0-9a-fA-F]{24}$/)
});

// Rate limit: 10 requests/hour per user
const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => req.user.id
});
```

### Response Sanitization

- Strip any potential PII from AI responses
- Limit response length
- Cache results to minimize API calls

---

## Deployment Security

### Vercel (Frontend)

- Automatic HTTPS
- Security headers via `vercel.json`
- Environment variables in Vercel dashboard (not code)

### Render (Backend)

- Automatic HTTPS
- Private networking to MongoDB Atlas
- Environment variables in Render dashboard
- Health checks for zero-downtime deploys

### MongoDB Atlas

- Network access: Render VPC only
- Database user: least privilege (read/write only)
- Encryption at rest: enabled
- Backup: enabled with point-in-time recovery

---

## Security Checklist

### Pre-Deployment

- [ ] All secrets in environment variables
- [ ] No hardcoded credentials in code
- [ ] `.env` in `.gitignore`
- [ ] `.env.example` committed without values
- [ ] Helmet middleware configured
- [ ] CORS restricted to frontend origin
- [ ] Rate limiting on all endpoints
- [ ] Zod validation on all routes
- [ ] SSRF prevention: server allowlist only
- [ ] JWT secret is 256-bit random
- [ ] bcrypt rounds >= 12
- [ ] Error handler doesn't leak stack traces
- [ ] Audit logging on all state changes

### Runtime

- [ ] MongoDB Atlas network access restricted
- [ ] Vercel/Render env vars set
- [ ] HTTPS enforced everywhere
- [ ] Monitoring alerts on failed auth/verification
- [ ] Regular dependency updates (`npm audit`)

### Incident Response

- [ ] Log aggregation (Render logs + MongoDB Atlas logs)
- [ ] Alert on repeated failed logins
- [ ] Alert on verification failures
- [ ] Audit log retention: 1 year minimum
- [ ] Key rotation procedure documented

---

## Known Limitations

1. **No MFA**: JWT-only auth; consider TOTP for production
2. **No session revocation**: Stateless JWT; refresh token blacklist optional
3. **Demo lab in-memory**: Not persistent across restarts; replace with real infra adapters
4. **No encryption at application layer**: Relies on TLS and MongoDB encryption
5. **OpenRouter optional**: If used, API key must be protected

---

## Phase 5 Verification Controls

- Verification URLs are selected exclusively from a server-side registry of eight
  demo keys. Client payloads cannot supply a URL or target hostname.
- The internal snapshot endpoint requires `INTERNAL_DEMO_SECRET` plus a valid
  owner ID.
- Verification requests use `VERIFICATION_TIMEOUT_MS`, reject redirects,
  enforce a 1MB response limit and validate the demo response schema.
- Verification success is determined only by comparing the server-observed
  configuration field with the immutable change condition.
- A verification lock and closed-status checks prevent duplicate concurrent
  closures.
- Database verification evidence and audit entries are created only through
  backend verification workflows.
- Manual closure is explicitly classified as `closed_unverified` and restricted
  to team-lead authorization.
- Demo state is stored in `DemoServiceState` with a unique
  `{ owner, serviceKey }` index.

## Reporting Security Issues

Email security issues to: `security@putback.example.com`

Include:
- Description of vulnerability
- Steps to reproduce
- Potential impact
- Suggested fix (if any)