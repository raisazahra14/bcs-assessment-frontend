import { execFileSync } from 'node:child_process';

const SEEDED_PROFILES: Record<
	string,
	{
		fullName: string;
		email: string;
		phone: string | null;
		educationLevel: string | null;
		profile: Array<{
			type: string;
			label: string;
			value: string;
			options?: string[];
		}>;
	}
> = {
	'raka.pratama@bcs-logistics.co.id': {
		fullName: 'Raka Pratama',
		email: 'raka.pratama@bcs-logistics.co.id',
		phone: '0812-8890-4412',
		educationLevel: null,
		profile: [
			{ type: 'text', label: 'Nama Lengkap', value: 'Raka Pratama' },
			{ type: 'text', label: 'NIK', value: 'BCS-04192' },
			{ type: 'text', label: 'Title / Jabatan', value: 'Operations Coordinator' },
			{ type: 'text', label: 'Departemen', value: 'Supply Chain & Port' },
			{ type: 'text', label: 'Lokasi Kerja', value: 'Cilegon, Banten' },
			{
				type: 'select',
				label: 'Jenis Kelamin',
				value: 'Laki-laki',
				options: ['Laki-laki', 'Perempuan']
			},
			{ type: 'text', label: 'Tanggal Lahir', value: '14/05/1995' },
			{ type: 'email', label: 'Email Aktif', value: 'raka.pratama@bcs-logistics.co.id' },
			{ type: 'tel', label: 'No. WhatsApp', value: '0812-8890-4412' }
		]
	},
	'dimas.wijaya@email.com': {
		fullName: 'Dimas Wijaya',
		email: 'dimas.wijaya@email.com',
		phone: '0812-3456-7890',
		educationLevel: 'S1 Teknik Industri',
		profile: [
			{ type: 'text', label: 'Nama Lengkap', value: 'Dimas Wijaya' },
			{ type: 'text', label: 'Tempat, Tanggal Lahir', value: 'Serang, 14/05/1998' },
			{
				type: 'select',
				label: 'Jenis Kelamin',
				value: 'Laki-laki',
				options: ['Laki-laki', 'Perempuan']
			},
			{ type: 'email', label: 'Email Aktif', value: 'dimas.wijaya@email.com' },
			{ type: 'tel', label: 'No. WhatsApp', value: '0812-3456-7890' },
			{ type: 'text', label: 'Posisi yang Dilamar', value: 'Supply Chain Supervisor' },
			{ type: 'text', label: 'Pendidikan Terakhir', value: 'S1 Teknik Industri' },
			{ type: 'text', label: 'Kode Kandidat', value: 'BCS-KND-2026-084' }
		]
	},
	'nadia.putri@kampus.ac.id': {
		fullName: 'Nadia Putri',
		email: 'nadia.putri@kampus.ac.id',
		phone: '0813-7721-9034',
		educationLevel: 'S1 (Semester 7)',
		profile: [
			{ type: 'text', label: 'Nama Lengkap', value: 'Nadia Putri' },
			{
				type: 'select',
				label: 'Jenis Kelamin',
				value: 'Perempuan',
				options: ['Laki-laki', 'Perempuan']
			},
			{ type: 'text', label: 'Tempat, Tanggal Lahir', value: 'Bekasi, 22/08/2003' },
			{ type: 'email', label: 'Email Aktif', value: 'nadia.putri@kampus.ac.id' },
			{ type: 'tel', label: 'No. WhatsApp', value: '0813-7721-9034' },
			{ type: 'text', label: 'Jenjang Pendidikan', value: 'S1 (Semester 7)' },
			{ type: 'text', label: 'Program Studi (Prodi)', value: 'Manajemen Logistik' },
			{ type: 'text', label: 'Posisi Magang', value: 'Warehouse Operations Intern' },
			{ type: 'text', label: 'Periode Magang', value: 'Januari – Juni 2027' },
			{ type: 'text', label: 'Kode Kandidat', value: 'BCS-MGG-2026-019' }
		]
	}
};

function runPhp<T = unknown>(phpBody: string, args: Record<string, unknown> = {}): T {
	const dbHost = process.env.E2E_DB_HOST || '127.0.0.1';
	const dbPort = process.env.E2E_DB_PORT || '5432';
	const dbName = process.env.E2E_DB_NAME || 'mybcs_db';
	const dbUser = process.env.E2E_DB_USER || 'postgres';
	const dbPass = process.env.E2E_DB_PASS || 'postgres';

	const script = `<?php
$args = json_decode(getenv('E2E_PHP_ARGS') ?: '{}', true, 512, JSON_THROW_ON_ERROR);
$pdo = new PDO(
    'pgsql:host=${dbHost};port=${dbPort};dbname=${dbName}',
    '${dbUser}',
    '${dbPass}'
);
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
${phpBody}
`;

	const out = execFileSync('php', [], {
		input: script,
		encoding: 'utf8',
		env: {
			...process.env,
			E2E_PHP_ARGS: JSON.stringify(args)
		}
	});

	return (out.trim() ? JSON.parse(out) : null) as T;
}

export function resetDemoParticipants(usernames?: string[]): void {
	const targetUsers = usernames && usernames.length > 0 ? usernames : Object.keys(SEEDED_PROFILES);
	const seeds = targetUsers.map((u) => ({
		username: u,
		...(SEEDED_PROFILES[u] ?? null)
	}));

	runPhp(
		`
$pdo->beginTransaction();
$findStmt = $pdo->prepare('SELECT id FROM assessment.assessment_participants WHERE LOWER(username) = LOWER(:u)');
$delAnswers = $pdo->prepare('DELETE FROM assessment.participant_test_answers WHERE attempt_id IN (SELECT id FROM assessment.participant_test_attempts WHERE participant_id = :pid)');
$delScores = $pdo->prepare('DELETE FROM assessment.participant_test_scores WHERE participant_id = :pid');
$delAttempts = $pdo->prepare('DELETE FROM assessment.participant_test_attempts WHERE participant_id = :pid');
$delSubmissions = $pdo->prepare('DELETE FROM assessment.assessment_submissions WHERE participant_id = :pid');
$delSessions = $pdo->prepare('DELETE FROM assessment.participant_sessions WHERE participant_id = :pid');
$resetParticipant = $pdo->prepare("
    UPDATE assessment.assessment_participants
    SET status = 'invited',
        is_locked = false,
        failed_login_attempts = 0,
        locked_until = NULL,
        session_count = 0,
        session_locked = false,
        current_session_expires_at = NULL,
        full_name = COALESCE(:full_name, full_name),
        email = COALESCE(:email, email),
        phone = :phone,
        education_level = :education_level,
        profile_json = COALESCE(:profile_json::jsonb, profile_json)
    WHERE id = :pid
");

foreach ($args['seeds'] as $seed) {
    $findStmt->execute([':u' => $seed['username']]);
    $pid = $findStmt->fetchColumn();
    if (!$pid) {
        throw new RuntimeException('Demo participant not found in DB: ' . $seed['username']);
    }
    $delAnswers->execute([':pid' => $pid]);
    $delScores->execute([':pid' => $pid]);
    $delAttempts->execute([':pid' => $pid]);
    $delSubmissions->execute([':pid' => $pid]);
    $delSessions->execute([':pid' => $pid]);
    $resetParticipant->execute([
        ':pid' => $pid,
        ':full_name' => $seed['fullName'] ?? null,
        ':email' => $seed['email'] ?? null,
        ':phone' => $seed['phone'] ?? null,
        ':education_level' => $seed['educationLevel'] ?? null,
        ':profile_json' => isset($seed['profile']) ? json_encode($seed['profile'], JSON_UNESCAPED_UNICODE) : null,
    ]);
}

$pdo->exec("DELETE FROM assessment.captcha_challenges WHERE expires_at < NOW() OR used_at IS NOT NULL");
$pdo->commit();
echo json_encode(['ok' => true]);
`,
		{ seeds }
	);
}

export function setCaptchaChallengeCode(challengeId: string, code: string): void {
	runPhp(
		`
$stmt = $pdo->prepare("
    UPDATE assessment.captcha_challenges
    SET answer_hash = :hash,
        used_at = NULL,
        expires_at = NOW() + interval '5 minutes'
    WHERE id = :id
");
$stmt->execute([
    ':hash' => hash('sha256', strtolower(trim((string) $args['code']))),
    ':id' => $args['challengeId'],
]);
if ($stmt->rowCount() !== 1) {
    throw new RuntimeException('Captcha challenge not found: ' . $args['challengeId']);
}
echo json_encode(['ok' => true]);
`,
		{ challengeId, code }
	);
}

export function expireParticipantSessionInDb(username: string, secondsAgo = 60): void {
	runPhp(
		`
$stmt = $pdo->prepare("
    UPDATE assessment.assessment_participants
    SET current_session_expires_at = NOW() - (:sec::text || ' seconds')::interval
    WHERE LOWER(username) = LOWER(:u)
");
$stmt->execute([
    ':sec' => (int) $args['secondsAgo'],
    ':u' => $args['username'],
]);
if ($stmt->rowCount() !== 1) {
    throw new RuntimeException('Participant not found for session expiry: ' . $args['username']);
}
echo json_encode(['ok' => true]);
`,
		{ username, secondsAgo }
	);
}

export function expireCfitSubtestInDb(
	username: string,
	subtestIndex: number,
	secondsAgo = 15
): void {
	runPhp(
		`
$stmt = $pdo->prepare("
    SELECT a.id, a.subtest_expires_at_json
    FROM assessment.participant_test_attempts a
    JOIN assessment.assessment_participants p ON p.id = a.participant_id
    JOIN assessment.test_modules m ON m.id = a.test_module_id
    WHERE LOWER(p.username) = LOWER(:u) AND m.slug = 'cfit'
");
$stmt->execute([':u' => $args['username']]);
$row = $stmt->fetch(PDO::FETCH_ASSOC);
if (!$row) {
    throw new RuntimeException('CFIT attempt not found for: ' . $args['username']);
}
$slots = json_decode($row['subtest_expires_at_json'] ?: '[null,null,null,null]', true);
$idx = (int) $args['subtestIndex'];
$slots[$idx] = gmdate('Y-m-d\\TH:i:s\\Z', time() - (int) $args['secondsAgo']);
$upd = $pdo->prepare('UPDATE assessment.participant_test_attempts SET subtest_expires_at_json = :slots::jsonb WHERE id = :id');
$upd->execute([
    ':slots' => json_encode($slots),
    ':id' => $row['id'],
]);
echo json_encode(['ok' => true, 'slots' => $slots]);
`,
		{ username, subtestIndex, secondsAgo }
	);
}

export function expireTestAttemptInDb(
	username: string,
	slug: 'kraepelin' | 'tiu' | 'tbc' | 'cfit',
	secondsAgo = 15
): void {
	runPhp(
		`
$stmt = $pdo->prepare("
    UPDATE assessment.participant_test_attempts a
    SET expires_at = NOW() - (:sec::text || ' seconds')::interval
    FROM assessment.assessment_participants p, assessment.test_modules m
    WHERE a.participant_id = p.id
      AND a.test_module_id = m.id
      AND LOWER(p.username) = LOWER(:u)
      AND m.slug = :slug
");
$stmt->execute([
    ':sec' => (int) $args['secondsAgo'],
    ':u' => $args['username'],
    ':slug' => $args['slug'],
]);
if ($stmt->rowCount() !== 1) {
    throw new RuntimeException('Attempt not found for ' . $args['username'] . ' / ' . $args['slug']);
}
echo json_encode(['ok' => true]);
`,
		{ username, slug, secondsAgo }
	);
}

export interface ParticipantDbSnapshot {
	participant: {
		id: string;
		username: string;
		participant_type: string;
		status: string;
		is_locked: boolean;
		session_count: number;
		session_locked: boolean;
		current_session_expires_at: string | null;
		full_name: string;
		phone: string | null;
		email: string | null;
	};
	attempts: Array<{
		slug: string;
		status: string;
		answered_count: number;
		total_count: number;
		expires_at: string | null;
		subtest_expires_at_json: (string | null)[] | null;
	}>;
	scores: Array<{
		slug: string;
		raw_score: string | null;
		standard_score: string | null;
		category_label: string | null;
	}>;
	submission: {
		receipt_id: string;
		completed_tests_json: string[];
		hr_decision: string;
	} | null;
	activeSessionsCount: number;
}

export function getParticipantDbSnapshot(username: string): ParticipantDbSnapshot {
	return runPhp<ParticipantDbSnapshot>(
		`
$pStmt = $pdo->prepare('
    SELECT id, username, participant_type, status, is_locked, session_count, session_locked,
           current_session_expires_at, full_name, phone, email
    FROM assessment.assessment_participants
    WHERE LOWER(username) = LOWER(:u)
');
$pStmt->execute([':u' => $args['username']]);
$participant = $pStmt->fetch(PDO::FETCH_ASSOC);
if (!$participant) {
    throw new RuntimeException('Participant not found: ' . $args['username']);
}
$pid = $participant['id'];

$aStmt = $pdo->prepare('
    SELECT m.slug, a.status, a.answered_count, a.total_count, a.expires_at, a.subtest_expires_at_json
    FROM assessment.participant_test_attempts a
    JOIN assessment.test_modules m ON m.id = a.test_module_id
    WHERE a.participant_id = :pid
    ORDER BY m.slug
');
$aStmt->execute([':pid' => $pid]);
$attempts = array_map(function ($row) {
    $row['subtest_expires_at_json'] = $row['subtest_expires_at_json']
        ? json_decode($row['subtest_expires_at_json'], true)
        : null;
    return $row;
}, $aStmt->fetchAll(PDO::FETCH_ASSOC));

$sStmt = $pdo->prepare('
    SELECT m.slug, s.raw_score, s.standard_score, s.category_label
    FROM assessment.participant_test_scores s
    JOIN assessment.test_modules m ON m.id = s.test_module_id
    WHERE s.participant_id = :pid
    ORDER BY m.slug
');
$sStmt->execute([':pid' => $pid]);
$scores = $sStmt->fetchAll(PDO::FETCH_ASSOC);

$subStmt = $pdo->prepare('
    SELECT receipt_id, completed_tests_json, hr_decision
    FROM assessment.assessment_submissions
    WHERE participant_id = :pid
');
$subStmt->execute([':pid' => $pid]);
$submission = $subStmt->fetch(PDO::FETCH_ASSOC) ?: null;
if ($submission) {
    $submission['completed_tests_json'] = json_decode($submission['completed_tests_json'], true);
}

$sessStmt = $pdo->prepare('
    SELECT COUNT(*) FROM assessment.participant_sessions
    WHERE participant_id = :pid AND revoked_at IS NULL
');
$sessStmt->execute([':pid' => $pid]);
$activeSessionsCount = (int) $sessStmt->fetchColumn();

echo json_encode([
    'participant' => $participant,
    'attempts' => $attempts,
    'scores' => $scores,
    'submission' => $submission,
    'activeSessionsCount' => $activeSessionsCount,
]);
`,
		{ username }
	);
}
