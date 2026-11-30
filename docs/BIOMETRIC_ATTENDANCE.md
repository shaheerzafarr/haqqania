# GPS and Face Verified Attendance

Teachers mark attendance from their own phone. The server checks location, that a live person is in front of the camera, and that the face matches the signed-in teacher's enrolled template. The browser only relays readings and images; it decides nothing.

GPS and face verification reduce fraud. They do not make it impossible. Read [Known limitations](#known-limitations) before relying on them.

## How it works

```
phone ──HTTPS──> proxy ──> frontend ──> backend (NestJS) ──> MongoDB
                                           │ private network, bearer token
                                           └──> face-service (Python, no internet, no published port)
```

1. **Once, at first sign-in:** the teacher presses *Start Face Scan*, looks at the camera and moves their head right, left, up and down.
2. **Every check-in and checkout:** the page reads GPS and the server judges it. Only in the zone does the camera open. The teacher looks at it and turns their head once, to a side chosen at random. Attendance is then marked.

The page sends about four small JPEGs per second. The face service measures each one; NestJS decides. Only the current instruction is ever sent to the phone. At the end the mean match score must pass; the session is consumed and attendance is written in the same request, with the server's clock.

Every frame that counts must also resemble the registered teacher, so another person cannot perform the movement. A turn counts only when two independent measurements agree, which moving a flat photo cannot achieve. A repeated image is ignored. A session works once, for one account, for 90 seconds.

Administrators decide one thing: the *Requires biometric* tick box on each teacher. There are no codes and no face settings. Teachers manage their own face on their **Biometric** page.

## Setup

1. Add two secrets to `.env` next to `docker-compose.yml`. Compose refuses to start without them.

   ```bash
   echo "FACE_SERVICE_TOKEN=$(openssl rand -hex 32)" >> .env
   echo "BIOMETRIC_ENCRYPTION_KEY=$(openssl rand -base64 32)" >> .env
   ```

   Back up `BIOMETRIC_ENCRYPTION_KEY` **separately from the database**. If it is lost, every teacher must enroll again. If it is stored with a database dump, the encryption protects nothing.

2. `docker compose up -d --build`. The first build downloads about 51 MB of model files, pinned by checksum. Allow 1 GB RAM for the face service (it used about 175 MB in testing, and about 120 ms of one CPU core per frame).

3. Put HTTPS in front of port 3000. Browsers block the camera and location without it. With Caddy:

   ```
   your-madrasa-domain.com {
       reverse_proxy 127.0.0.1:3000
   }
   ```

4. Check the service: `GET /api/v1/biometrics/status` as an administrator should report `faceServiceAvailable` and `encryptionReady`.

Face verification is required by default. Teachers who existed before the feature scan their face at their next sign-in, like new ones.

### Upgrading an existing installation

On first start the geofence moves to 24.9494894, 66.9988765 **only if** it still holds the old seeded coordinates (24.956027, 66.997261, about 735 m away). A location an administrator has changed is left alone. The move is recorded in the audit log.

## First sign-in

1. An administrator creates the teacher, with *Requires biometric* ticked (the default). The teacher receives an email with the sign-in link and password. Set `WEB_HOSTED_URL` to your public HTTPS address, and configure Resend or SMTP.
2. At first sign-in only the scan page is available. A short notice is shown under the button; pressing the button is the teacher's agreement and is kept on record (`biometricconsents`, audit log). The server enforces the step (403 `FACE_ENROLLMENT_REQUIRED`), not just the page.
3. After the scan the teacher continues to attendance.

**Security:** whoever knows the password chooses the face, at first sign-in and later with *Reset Face*. Every new account has the same default password. Have teachers change it at once; otherwise a colleague who knows it can register their own face. Every registration, reset and deletion is in the audit log.

### The Biometric page (teacher)

- **Reset Face (Scan Again):** the current face keeps working until the new scan is complete, then it is replaced.
- **Delete My Face:** attendance cannot be marked until the teacher scans again. The rest of the portal stays open.

### Requires biometric (administrator)

- **Ticked:** the face is needed for every check-in and checkout. The GPS-only route refuses this teacher.
- **Unticked:** no scan, no Biometric page. Check-in and checkout need location only, and for these teachers location is enforced even when *Require GPS location verification* is off. Use it for niqab, no camera, or anyone who declines.
- **Unticking later** deletes the registered face and takes effect at once. **Ticking again** asks for a new scan before anything else.

The choice is stored on the account (`users.biometricRequired`, missing means ticked) and changes are in the audit log. Attendance recorded this way has the method `gps`.

## Manual attendance

For camera or GPS failure, a face covering, accessibility, or anyone who declines: **Attendance > Manual Entry** (administrators only, reason required, audited). To record only an arrival, choose *Present* and leave *Check Out* empty; the teacher can check out later and the time counts from the recorded arrival.

An unsuccessful check is not evidence of misconduct. Poor light and dirty lenses are the usual causes.

## Thresholds and how they were chosen

Models: YuNet detector (MIT), SFace recogniser (Apache-2.0, 128-D, cosine similarity), head pose MobileNetV2 (MIT, trained on 300W-LP), MiniFASNet V2 + V1SE anti-spoof (Apache-2.0, recorded only). InsightFace's ArcFace packs were not used because their weights are licensed for non-commercial research only.

**Match threshold 0.45.** Measured on LFW with the production pipeline: 9,161,340 comparisons between 4,281 different people.

| Threshold | False accepts (different people) | False rejects (LFW pairs, single uncontrolled photo) |
|---|---|---|
| 0.363 (OpenCV's default) | 1 in 1,200 | about 2.4% |
| 0.40 | 1 in 5,300 | 3.1% |
| 0.42 | 1 in 13,000 | 4.1% |
| **0.45** | **1 in 48,000** | about 5.7% |
| 0.50 | 1 in 250,000 | 9.6% |

The false reject column is pessimistic for this use: LFW photographs are uncontrolled, whereas a session averages at least six cooperative frontal frames. On Pointing'04 (15 people, two sessions) the lowest 1% of same-person frontal scores was 0.665.

**Continuity 0.40** (turned frames): same person at 45° scored at least 0.50 (1st percentile), other people at most 0.366.

**Head turn:** landmark yaw 0.25 **and** head pose yaw 12°. Pointing'04 neutral frames stay within -0.09 to 0.05 (landmarks, 5th to 95th percentile); 45° turns have a median of about 0.5, and 30° turns read at least 21° on the pose model (5th percentile). Simulated flat prints swung by up to 55° read at most 8.7° (95th percentile).

**Up and down 8°,** relative to the person's own straight-ahead frame: at the positions labelled 30° on Pointing'04, up is recognised in 100% and down in 93% of photographs, at 60° in 100%, and they were never confused. Used only for the first scan, where they protect nothing, so the scan moves on after about 10 seconds of trying.

**The passive anti-spoof model decides nothing** unless `LIVENESS_THRESHOLD` is set. It separated the public samples well, but scored the first real user on a real webcam between 0.03 and 0.92, with a mean of about 0.27, so no threshold both admits them and means anything. Scores are still recorded. Likewise ear-to-shoulder tilts were removed: they caused most failures of the first real attempts.

**Thresholds are not editable in the portal,** and values saved there by earlier versions are ignored. 0.70 looks reasonable and would have locked out everyone.

### Calibrating on site (do this before relying on it)

1. Radius: walk from the entrance to the farthest classroom pressing *Test My Current GPS*. Set the radius to the largest distance plus a margin, and reduce the accuracy limit (initially 120 m) to the worst value you see indoors.
2. Let three to five teachers use it for a week. Review `GET /biometrics/teachers/:id/attempts`. Genuine match scores should be well above 0.45.
3. Attack it, in the actual rooms, with a printed photo, a photo on another phone, and a **video of a head turn** on another phone. The video is the weak point: if it passes, see whether the recorded passive scores separate it from genuine attempts on your devices, and only then set `LIVENESS_THRESHOLD`.
4. To measure in bulk, put consented frames in two folders and run:

   ```bash
   docker build --target test -t haqqania-face-test face-service
   docker run --rm --network none -v /path:/data:ro haqqania-face-test \
     python -m calibration.calibrate live /data/live /data/spoof
   ```

LFW is mostly Western public figures. Error rates can differ for your teachers, which is another reason for step 2.

## API

All routes are under `/api/v1` and require a JWT.

| Method and path | Who | Purpose |
|---|---|---|
| `POST /attendance/verification` | Teacher | Check location and start a challenge |
| `POST /attendance/verification/:id/frame` | Session owner | One JPEG (multipart `frame`, at most 500 KB) |
| `DELETE /attendance/verification/:id` | Session owner | Cancel |
| `GET /biometrics/me` | Teacher | Own status and the notice |
| `POST /biometrics/me/enrollment` | Teacher | Agree to the notice and start a scan; `replace: true` for a reset |
| `DELETE /biometrics/me` | Teacher | Delete the own face |
| `POST /biometrics/enrollment/:id/frame`, `DELETE /biometrics/enrollment/:id` | Session owner | Scan frame / cancel |
| `GET /biometrics/status` | Admin | Service health |
| `GET /biometrics/teachers/:id/attempts` | Admin | Recent scores |
| `POST /teachers`, `PATCH /teachers/:id` | Admin | `biometricRequired` (default true) |

Changed: `POST /attendance/mark` (GPS only) returns 403 `FACE_VERIFICATION_REQUIRED` for teachers who require biometric. `GET /school-settings` omits `biometricRules` for teachers. `POST /attendance/verify-location` no longer returns the school coordinates. Error responses may carry a machine-readable `code`.

Face service (internal): `GET /health`, `GET /v1/info`, `POST /v1/analyze`.

## Database

| Collection | Contents | Indexes |
|---|---|---|
| `biometrictemplates` | AES-256-GCM encrypted embedding, model version, status, enrolledBy/At, lastVerifiedAt | unique `userId` |
| `biometricconsents` | Notice version, acceptedAt, withdrawnAt (history kept) | unique active consent per user |
| `biometricsessions` | Challenge progress, outcome, scores, GPS | TTL: 30 days; 5 minutes after expiry for unfinished enrollments |

Existing: `attendance.events[].verification` and `attendance.verificationMethod` were added; `schoolsettings` gained `biometricRules.requireFaceVerification` (emergency switch, API only, Super Admin) and `geofenceSeedVersion`; `users` gained `faceEnrollmentPending` and `biometricRequired`; new audit actions. Old documents stay valid.

## Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `WEB_HOSTED_URL` | backend | Sign-in link in account emails; public HTTPS address |
| `FACE_SERVICE_TOKEN` | backend, face-service | Shared secret, at least 32 characters |
| `FACE_SERVICE_URL`, `FACE_SERVICE_TIMEOUT_MS` | backend | Internal URL (set by Compose); timeout, default 8000 |
| `BIOMETRIC_ENCRYPTION_KEY` | backend | 32 bytes, base64 |
| `BIOMETRIC_KEY_ID`, `BIOMETRIC_PREVIOUS_KEYS` | backend | Key rotation |
| `FACE_MATCH_THRESHOLD`, `FACE_CONTINUITY_THRESHOLD`, `LIVENESS_THRESHOLD`, `LIVENESS_TURN_YAW`, `LIVENESS_NOD_PITCH`, `FACE_MIN_BRIGHTNESS`, `FACE_MIN_CONTRAST`, `FACE_MIN_SHARPNESS` | backend | Override calibrated defaults |
| `FACE_WORKERS`, `FACE_MAX_QUEUE`, `FACE_MAX_IMAGE_BYTES`, `FACE_MAX_IMAGE_PIXELS` | face-service | Capacity and limits. Compose passes only `FACE_WORKERS` |
| `TRUST_PROXY` | backend | `uniquelocal` only once port 5006 is not public; see below |

**Rotating the key:** move the old key to `BIOMETRIC_PREVIOUS_KEYS=k1:<old>`, set a new `BIOMETRIC_ENCRYPTION_KEY` and `BIOMETRIC_KEY_ID=k2`, restart. Old templates stay readable and are rewritten at re-enrollment.

**Changing a model:** update `MODEL_VERSION` in `face-service/app/config.py`. Existing templates are then refused until re-enrollment.

**Rate limits behind the proxy:** signed-in requests are limited per account. Login is limited per IP (10 per minute), and through the Next.js proxy all teachers share one IP, so a busy morning can hit it. To fix: change the backend port in `docker-compose.yml` to `127.0.0.1:5006:5006`, then set `TRUST_PROXY=uniquelocal`.

## Testing

```bash
# Backend unit tests
cd haqqania-backend && npm test

# Backend integration: real app and MongoDB, scripted face service.
# The database is dropped; its name must end in _e2e.
docker run -d --rm --name haqqania-e2e-mongo -p 127.0.0.1:27099:27017 mongo:7
E2E_MONGODB_URI=mongodb://127.0.0.1:27099/haqqania_e2e npm run test:e2e
docker stop haqqania-e2e-mongo

# Face service (real models). Add -v and FACE_TEST_POSE_DIR for real photographs.
cd ../haqqania && docker build --target test -t haqqania-face-test face-service
docker run --rm --network none haqqania-face-test
```

In PowerShell set the variable first: `$env:E2E_MONGODB_URI = '...'; npm run test:e2e`.

## Known limitations

- **Injected video.** Someone technically able to replace the camera feed (virtual camera, rooted phone, scripted browser) with pictures of the teacher in each position can pass. A browser cannot prove that images come from a real camera. The automated browser test works exactly this way. Closing this requires a native app with device attestation.
- **Fake GPS.** Android mock-location apps can report any position. A browser cannot detect this.
- **Physical spoofs are not yet validated.** No printed photo, second phone or mask has been tested against a real phone camera. A flat photo cannot imitate a head turn, but **someone holding up a phone that plays a video of the teacher turning the right way can probably pass**: the passive model that would have to catch it rejects genuine people and is off. Do the on-site tests above. Realistic masks and live deepfakes are out of scope.
- **Same face on two accounts.** Templates are never searched across teachers, by design, so this is not detected.
- **Location is checked when a session starts**, not again at the end (at most 90 seconds later by default).
- **Twins and close relatives** may match.
- **Niqab, heavy occlusion, some disabilities:** untick *Requires biometric*, or use manual attendance.
- **Location-only teachers** can be checked in by anyone who has their password and is at the madrasa, or fakes its location.
- **Deletion and backups.** Deleting a template does not remove its encrypted copy from existing database backups. Expire backups accordingly.
- **Tested on** desktop Chrome with a simulated camera showing photographs of nine people, and a phone-sized screen. Not tested on physical Android devices.
