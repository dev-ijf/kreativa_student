// Same class number across campuses (Kelas 3, Primary 3) share one question pool.
// Secondary year N is grade 6+N (Secondary 1 = grade 7). Kindergarten is excluded.

export function gradeNumberExpr(gradeAlias: string, schoolAlias: string): string {
  const gradeName = `${gradeAlias}.name`;
  const schoolName = `${schoolAlias}.name`;
  const digits = `NULLIF(regexp_replace(${gradeName}, '[^0-9]', '', 'g'), '')::int`;
  return `CASE
    WHEN ${gradeName} ~* 'kindergarten' THEN NULL
    WHEN ${schoolName} ILIKE '%high%' OR ${schoolName} ILIKE '%secondary%' OR ${schoolName} ILIKE '%smp%' THEN
      CASE
        WHEN ${gradeName} ~* 'secondary' THEN 6 + ${digits}
        ELSE ${digits}
      END
    WHEN ${gradeName} ~* '^(primary|kelas)' THEN ${digits}
    ELSE NULL
  END`;
}

/** level_grade ids with the same class number as $levelParam (e.g. $2). */
export function sameGradeIdsSql(levelParam: string): string {
  const mine = gradeNumberExpr('mine', 'mine_school');
  const peer = gradeNumberExpr('peer', 'peer_school');
  return `SELECT peer.id
    FROM core_level_grades mine
    JOIN core_schools mine_school ON mine_school.id = mine.school_id
    JOIN core_level_grades peer ON TRUE
    JOIN core_schools peer_school ON peer_school.id = peer.school_id
    WHERE mine.id = ${levelParam}
      AND (${mine}) IS NOT NULL
      AND (${mine}) = (${peer})`;
}
