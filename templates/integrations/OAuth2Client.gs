/**
 * OAuth2Client.gs — Native OAuth 2.0 Client with PKCE and automatic token refresh.
 *
 * Implements RFC 6749 (OAuth 2.0) and RFC 7636 (PKCE) with zero external libraries.
 *
 * Capabilities:
 *  - Authorization Code Grant with PKCE (Proof Key for Code Exchange).
 *  - Automatic token refresh before expiration using UrlFetchApp.
 *  - Secure credential storage in Script Properties.
 *  - Provider presets for GitHub, Google, Slack, Salesforce, HubSpot, and Microsoft Graph.
 */

const OAuth2Client = {
  PROVIDERS: {
    google: {
      authEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenEndpoint: 'https://oauth2.googleapis.com/token',
      revokeEndpoint: 'https://oauth2.googleapis.com/revoke'
    },
    github: {
      authEndpoint: 'https://github.com/login/oauth/authorize',
      tokenEndpoint: 'https://github.com/login/oauth/access_token'
    },
    slack: {
      authEndpoint: 'https://slack.com/oauth/v2/authorize',
      tokenEndpoint: 'https://slack.com/api/oauth.v2.access'
    },
    salesforce: {
      authEndpoint: 'https://login.salesforce.com/services/oauth2/authorize',
      tokenEndpoint: 'https://login.salesforce.com/services/oauth2/token',
      revokeEndpoint: 'https://login.salesforce.com/services/oauth2/revoke'
    },
    hubspot: {
      authEndpoint: 'https://app.hubspot.com/oauth/authorize',
      tokenEndpoint: 'https://api.hubapi.com/oauth/v1/token'
    },
    microsoft: {
      authEndpoint: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
      tokenEndpoint: 'https://login.microsoftonline.com/common/oauth2/v2.0/token'
    }
  },

  /**
   * Generates PKCE code_verifier and code_challenge (S256).
   *
   * @return {{codeVerifier: string, codeChallenge: string, method: string}}
   */
  generatePkce: function () {
    const raw = Utilities.getUuid() + '-' + Utilities.getUuid() + '-' + Utilities.getUuid();
    const verifier = raw.replace(/[^a-zA-Z0-9]/g, '').slice(0, 64);
    const hash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, verifier);
    const base64 = Utilities.base64Encode(hash);
    const challenge = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return {
      codeVerifier: verifier,
      codeChallenge: challenge,
      method: 'S256'
    };
  },

  /**
   * Builds the authorization URL for user consent.
   *
   * @param {{clientId: string, authEndpoint: string, redirectUri: string, scope?: string, state?: string}} config
   * @param {{usePkce?: boolean}} opts
   * @return {{url: string, state: string, codeVerifier?: string}}
   */
  getAuthorizationUrl: function (config, opts) {
    if (!config.clientId || !config.authEndpoint || !config.redirectUri) {
      throw new AppError('VALIDATION', 'clientId, authEndpoint, and redirectUri are required.');
    }

    const state = config.state || Utilities.getUuid();
    const params = [
      'response_type=code',
      'client_id=' + encodeURIComponent(config.clientId),
      'redirect_uri=' + encodeURIComponent(config.redirectUri),
      'state=' + encodeURIComponent(state)
    ];

    if (config.scope) {
      params.push('scope=' + encodeURIComponent(config.scope));
    }

    let codeVerifier = null;
    if (opts && opts.usePkce) {
      const pkce = this.generatePkce();
      codeVerifier = pkce.codeVerifier;
      params.push('code_challenge=' + encodeURIComponent(pkce.codeChallenge));
      params.push('code_challenge_method=S256');
    }

    const delim = config.authEndpoint.includes('?') ? '&' : '?';
    return {
      url: config.authEndpoint + delim + params.join('&'),
      state: state,
      codeVerifier: codeVerifier
    };
  },

  /**
   * Exchanges an authorization code for access and refresh tokens.
   *
   * @param {{clientId: string, clientSecret?: string, tokenEndpoint: string, redirectUri: string}} config
   * @param {string} code authorization code from redirect
   * @param {string=} codeVerifier optional PKCE verifier
   * @return {{accessToken: string, refreshToken?: string, expiresAt: number, scope?: string}}
   */
  exchangeCodeForToken: function (config, code, codeVerifier) {
    if (!code || !config.tokenEndpoint) {
      throw new AppError('VALIDATION', 'Authorization code and tokenEndpoint are required.');
    }

    const payload = {
      grant_type: 'authorization_code',
      code: code,
      redirect_uri: config.redirectUri,
      client_id: config.clientId
    };

    if (config.clientSecret) {
      payload.client_secret = config.clientSecret;
    }
    if (codeVerifier) {
      payload.code_verifier = codeVerifier;
    }

    const res = this.postForm_(config.tokenEndpoint, payload);
    return this.normalizeTokenResponse_(res);
  },

  /**
   * Refreshes an expired access token using a refresh token.
   *
   * @param {{clientId: string, clientSecret?: string, tokenEndpoint: string}} config
   * @param {string} refreshToken
   * @return {{accessToken: string, refreshToken: string, expiresAt: number}}
   */
  refreshToken: function (config, refreshToken) {
    if (!refreshToken || !config.tokenEndpoint) {
      throw new AppError('VALIDATION', 'refreshToken and tokenEndpoint are required.');
    }

    const payload = {
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: config.clientId
    };

    if (config.clientSecret) {
      payload.client_secret = config.clientSecret;
    }

    const res = this.postForm_(config.tokenEndpoint, payload);
    const tokens = this.normalizeTokenResponse_(res);
    // Keep existing refresh token if provider didn't rotate it
    if (!tokens.refreshToken) {
      tokens.refreshToken = refreshToken;
    }
    return tokens;
  },

  /**
   * Retrieves a valid access token for a service, refreshing automatically if expired.
   *
   * @param {string} serviceName identifier for storage (e.g. 'github_api', 'salesforce')
   * @param {{clientId: string, clientSecret?: string, tokenEndpoint: string}} config
   * @return {string} valid access token
   */
  getValidAccessToken: function (serviceName, config) {
    const saved = this.loadToken(serviceName);
    if (!saved || !saved.accessToken) {
      throw new AppError('CONFIG', 'No OAuth token stored for service: ' + serviceName);
    }

    const now = Date.now();
    const expiresAt = saved.expiresAt || 0;

    // If token is still valid (with 60-second safety buffer), return it
    if (expiresAt > now + 60000) {
      return saved.accessToken;
    }

    // Attempt token refresh
    if (!saved.refreshToken) {
      throw new AppError('UNAUTHENTICATED', 'Access token is expired and no refresh token is available for: ' + serviceName);
    }

    const refreshed = this.refreshToken(config, saved.refreshToken);
    this.saveToken(serviceName, refreshed);
    return refreshed.accessToken;
  },

  /**
   * Saves token data into Script Properties.
   */
  saveToken: function (serviceName, tokenData) {
    const props = PropertiesService.getScriptProperties();
    props.setProperty('OAUTH_TOKEN_' + serviceName.toUpperCase(), JSON.stringify(tokenData));
  },

  /**
   * Loads token data from Script Properties.
   */
  loadToken: function (serviceName) {
    const props = PropertiesService.getScriptProperties();
    const val = props.getProperty('OAUTH_TOKEN_' + serviceName.toUpperCase());
    if (!val) return null;
    try {
      return JSON.parse(val);
    } catch (_) {
      return null;
    }
  },

  /**
   * Internal HTTP form-encoded POST helper.
   * @private
   */
  postForm_: function (endpoint, data) {
    const body = Object.keys(data)
      .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(data[k]))
      .join('&');

    const res = UrlFetchApp.fetch(endpoint, {
      method: 'post',
      contentType: 'application/x-www-form-urlencoded',
      payload: body,
      headers: { Accept: 'application/json' },
      muteHttpExceptions: true
    });

    const status = res.getResponseCode();
    const text = res.getContentText();
    let json = {};
    try {
      json = JSON.parse(text);
    } catch (_) {
      throw new AppError('UPSTREAM', 'Invalid response from token endpoint: ' + text);
    }

    if (status >= 400 || json.error) {
      throw new AppError('UPSTREAM', 'OAuth error: ' + (json.error_description || json.error || text));
    }
    return json;
  },

  /**
   * Normalizes provider token response.
   * @private
   */
  normalizeTokenResponse_: function (res) {
    const expiresIn = Number(res.expires_in) || 3600;
    return {
      accessToken: res.access_token,
      refreshToken: res.refresh_token || null,
      tokenType: res.token_type || 'Bearer',
      expiresIn: expiresIn,
      expiresAt: Date.now() + expiresIn * 1000,
      scope: res.scope || ''
    };
  }
};

