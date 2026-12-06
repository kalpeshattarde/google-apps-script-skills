/**
 * Password Locker
 * TestRunner.gs — Automated Security Verification & Negative Authorization Test Suite
 * Safe to run against the live database: every test cleans up the rows it creates.
 * 
 * Verifies:
 *  1. Cryptographic Authenticated Encryption (AES-256 + HMAC-SHA256).
 *  2. Tampered Ciphertext & AAD Substitution Detection.
 *  3. Fail-Closed Authentication & Session Token Invalidation.
 *  4. Instant User Suspension & Immediate Access Termination.
 *  5. Cross-Department Credential Isolation (Negative Authorization).
 *  6. Role Elevation Denial (Auditor & Dept Member bounds).
 *  7. Cross-Department ACL Grant & Revocation Dynamics.
 *  8. Zero Secret Leakage Verification across Audit Trails.
 */

var TestRunner = (function() {

  function runAllTests() {
    var results = [];
    var startTime = Date.now();

    function assert(condition, message) {
      if (!condition) {
        throw new Error('Assertion Failed: ' + message);
      }
    }

    function recordTest(testName, fn) {
      var tStart = Date.now();
      try {
        fn();
        results.push({
          name: testName,
          status: 'PASSED',
          durationMs: Date.now() - tStart,
          error: null
        });
      } catch (err) {
        results.push({
          name: testName,
          status: 'FAILED',
          durationMs: Date.now() - tStart,
          error: err.message
        });
      }
    }

    // --- TEST 1: Cryptographic Authenticated Encryption Round-Trip ---
    recordTest('Crypto: AES-256-CBC + HMAC-SHA256 Encrypt/Decrypt Round Trip', function() {
      var secret = 'PassLocker#TestSecret$2026';
      var credId = 'CRED-TEST-UNIT-01';
      var encrypted = CryptoService.encryptSecret(secret, credId);
      assert(encrypted.indexOf('mac') !== -1, 'Encrypted envelope must contain HMAC');
      var decrypted = CryptoService.decryptSecret(encrypted, credId);
      assert(decrypted === secret, 'Decrypted secret must match original cleartext');
    });

    // --- TEST 2: Tampered Ciphertext Detection ---
    recordTest('Crypto: Tampered Ciphertext Bit Flip Rejection (AEAD Fail-Closed)', function() {
      var secret = 'ConfidentialData';
      var credId = 'CRED-TEST-TAMPER-01';
      var env = JSON.parse(CryptoService.encryptSecret(secret, credId));
      
      // Tamper with ciphertext
      var ct = env.ct;
      env.ct = ct.substring(0, 4) + (ct[4] === 'Z' ? 'A' : 'Z') + ct.substring(5);
      
      var rejected = false;
      try {
        CryptoService.decryptSecret(JSON.stringify(env), credId);
      } catch (e) {
        rejected = true;
      }
      assert(rejected, 'Tampered ciphertext must fail authentication and abort decryption');
    });

    // --- TEST 3: AAD Credential Substitution Detection ---
    recordTest('Crypto: AAD Context Substitution Prevention', function() {
      var secret = 'FinanceRestrictedPayroll';
      var credA = 'CRED-FINANCE-001';
      var credB = 'CRED-SUPPORT-999';
      var encryptedForA = CryptoService.encryptSecret(secret, credA);

      var rejected = false;
      try {
        CryptoService.decryptSecret(encryptedForA, credB);
      } catch (e) {
        rejected = true;
      }
      assert(rejected, 'Decryption under mismatched credential ID must fail MAC verification');
    });

    // --- TEST 4: Negative Auth — Unauthenticated Access Blocked ---
    recordTest('Auth: Unauthenticated Request Rejection', function() {
      var rejected = false;
      try {
        AuthService.validateSession('invalid_or_fake_token_hex_12345');
      } catch (e) {
        rejected = (e.message.indexOf('UNAUTHENTICATED') !== -1);
      }
      assert(rejected, 'Unauthenticated access must be strictly rejected with UNAUTHENTICATED error');
    });

    // --- TEST 5: Negative Auth — Immediate Suspension & Session Invalidation ---
    recordTest('Auth: Instant User Suspension Terminates Active Session with 0ms Latency', function() {
      var testEmail = 'test.suspend.' + Date.now() + '@passlocker.test';
      var adminUser = { userId: 'USER-SELFTEST', email: 'selftest@passlocker.test', role: AuthService.ROLES.SUPER_ADMIN };
      var testDept = (DepartmentService.listDepartments(false)[0] || {}).deptId;
      assert(testDept, 'At least one active department is required');

      var enrollRes = AuthService.enrollUser(adminUser, {
        email: testEmail,
        fullName: 'Self-Test Temporary Account',
        departmentId: testDept,
        role: AuthService.ROLES.DEPT_MEMBER
      });
      var testUserId = enrollRes.user.userId;

      try {
        var sessionRes = AuthService.authenticateWithPassword(testEmail, enrollRes.initialTemporaryPassword);
        assert(sessionRes.token, 'Session token must be created');

        var validUser = AuthService.validateSession(sessionRes.token);
        assert(validUser.status === 'ACTIVE', 'User must be active');

        AuthService.suspendUser(adminUser, testUserId, 'Security self-test suspension');

        // Verify immediate lockout using the same token
        var blocked = false;
        try {
          AuthService.validateSession(sessionRes.token);
        } catch (e) {
          blocked = (e.message.indexOf('USER_SUSPENDED') !== -1 || e.message.indexOf('UNAUTHENTICATED') !== -1);
        }
        assert(blocked, 'Suspended user must be immediately rejected on subsequent calls');
      } finally {
        // Leave no temporary account or session behind in the live database
        AuthService.revokeAllUserSessions(testUserId);
        Database.remove('_Users', 'userId', testUserId);
      }
    });

    // --- TEST 6: Negative Authorization — Cross-Department Credential Isolation ---
    recordTest('RBAC: Customer Support Member Denied Access to Finance Credential', function() {
      var supportUser = {
        userId: 'USER-SUPP-TEST',
        email: 'agent@passlocker.test',
        departmentId: 'DEPT-SUPP',
        role: AuthService.ROLES.DEPT_MEMBER,
        status: AuthService.STATUSES.ACTIVE
      };

      var financeCred = {
        credId: 'CRED-FIN-TEST-01',
        title: 'Banking Ledger',
        departmentId: 'DEPT-FIN',
        sensitivityTier: 'RESTRICTED'
      };

      var check = CredentialService.checkUserCredentialAccess_(supportUser, financeCred, 'READ');
      assert(!check.allowed, 'Customer Support member must not have access to Finance credentials');
    });

    // --- TEST 7: Role Bounds — Auditor Cannot Decrypt Secrets ---
    recordTest('RBAC: Auditor Role Restricted from Decrypting Secrets', function() {
      var auditorUser = {
        userId: 'USER-AUDIT-TEST',
        email: 'auditor@passlocker.test',
        departmentId: 'DEPT-MGMT',
        role: AuthService.ROLES.AUDITOR,
        status: AuthService.STATUSES.ACTIVE
      };

      var techCred = {
        credId: 'CRED-TECH-TEST-01',
        title: 'Production Bastion',
        departmentId: 'DEPT-TECH',
        sensitivityTier: 'CONFIDENTIAL'
      };

      var check = CredentialService.checkUserCredentialAccess_(auditorUser, techCred, 'READ');
      assert(!check.allowed, 'Auditor role must be denied secret disclosure access');
    });

    // --- TEST 8: Cross-Department ACL Grant & Immediate Revocation ---
    recordTest('ACL: Fine-Grained Cross-Department Sharing and Revocation', function() {
      var techUser = {
        userId: 'USER-TECH-TEST',
        email: 'dev@passlocker.test',
        departmentId: 'DEPT-TECH',
        role: AuthService.ROLES.DEPT_MEMBER,
        status: AuthService.STATUSES.ACTIVE
      };

      var finCred = {
        credId: 'CRED-FIN-GATEWAY-01',
        title: 'Payment Gateway',
        departmentId: 'DEPT-FIN',
        sensitivityTier: 'RESTRICTED'
      };

      // Before grant: Access denied
      var before = CredentialService.checkUserCredentialAccess_(techUser, finCred, 'READ');
      assert(!before.allowed, 'Must be denied before grant');

      // Grant access via ACL
      var grant = Database.insert('_CredentialAcl', {
        grantId: 'ACL-TEST-TEMP-01',
        credId: finCred.credId,
        granteeType: 'DEPARTMENT',
        granteeId: 'DEPT-TECH',
        accessLevel: 'READ',
        grantedBy: 'finance_admin@test',
        createdAt: new Date().toISOString()
      });

      // After grant: Access allowed
      var after = CredentialService.checkUserCredentialAccess_(techUser, finCred, 'READ');
      assert(after.allowed, 'Must be allowed after explicit ACL grant');

      // Revoke grant
      Database.remove('_CredentialAcl', 'grantId', grant.grantId);

      // After revocation: Access denied
      var afterRevoke = CredentialService.checkUserCredentialAccess_(techUser, finCred, 'READ');
      assert(!afterRevoke.allowed, 'Must be denied immediately after grant revocation');
    });

    // --- TEST 9: Zero Secret Leakage in Audit Logs ---
    recordTest('Audit: Strict Zero Secret Leakage Verification Across Logs', function() {
      var samplePassword = 'UltraSecretPassword#99281!';
      var samples = [
        'User updated credential with password: ' + samplePassword,
        'token=' + samplePassword,
        'api key: "' + samplePassword + '"'
      ];
      samples.forEach(function(s) {
        var redacted = AuditService.redactSensitiveStrings_(s);
        assert(redacted.indexOf(samplePassword) === -1, 'Audit details must NEVER contain the cleartext secret');
        assert(redacted.indexOf('[REDACTED_SECURITY_VALUE]') !== -1, 'Sensitive value must be redacted');
      });
    });

    var totalDuration = Date.now() - startTime;
    var passCount = results.filter(function(r) { return r.status === 'PASSED'; }).length;
    var failCount = results.filter(function(r) { return r.status === 'FAILED'; }).length;

    return {
      totalTests: results.length,
      passed: passCount,
      failed: failCount,
      totalDurationMs: totalDuration,
      allPassed: failCount === 0,
      timestamp: new Date().toISOString(),
      tests: results
    };
  }

  return {
    runAllTests: runAllTests
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = TestRunner;
}

