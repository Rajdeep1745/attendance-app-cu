-- Run once as a database administrator able to alter application tables and reference academic tables.
-- Existing data is preserved; the transaction fails if any academic combination is invalid.
BEGIN;
ALTER TABLE students ADD CONSTRAINT students_academic_option_fk
  FOREIGN KEY (program, semester) REFERENCES academic_programme_semesters(program, semester);
ALTER TABLE subjects ADD CONSTRAINT subjects_academic_option_fk
  FOREIGN KEY (program, semester) REFERENCES academic_programme_semesters(program, semester);
COMMIT;
