-- Platform reference data: the languages lessons can show and (from Phase 3) run.
-- Content files may update names/sort order; slugs are stable identifiers.
INSERT INTO "programming_languages" ("slug", "name", "monaco_id", "file_ext", "sort") VALUES
  ('java', 'Java', 'java', '.java', 10),
  ('python', 'Python', 'python', '.py', 20),
  ('javascript', 'JavaScript', 'javascript', '.js', 30),
  ('typescript', 'TypeScript', 'typescript', '.ts', 40),
  ('c', 'C', 'c', '.c', 50),
  ('cpp', 'C++', 'cpp', '.cpp', 60),
  ('csharp', 'C#', 'csharp', '.cs', 70)
ON CONFLICT ("slug") DO NOTHING;
