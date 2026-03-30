-- ============================================================
-- School Grading System - Supabase Schema
-- Run this in your Supabase SQL Editor (supabase.com/dashboard)
-- ============================================================

-- Enable RLS on all tables
-- Auth is handled by Supabase built-in auth

-- Students
CREATE TABLE students (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  student_number TEXT UNIQUE NOT NULL,
  grade_level TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Subjects (owned by a teacher)
CREATE TABLE subjects (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  teacher_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Grade components per subject (quizzes, exams, projects, etc.)
CREATE TABLE grade_components (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  type TEXT CHECK (type IN ('quiz', 'exam', 'project', 'assignment', 'activity')) NOT NULL,
  weight NUMERIC NOT NULL DEFAULT 100,
  max_score NUMERIC NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enrollments: which students are in which subjects
CREATE TABLE enrollments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, subject_id)
);

-- Grades: score per student per grade component
CREATE TABLE grades (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  enrollment_id UUID REFERENCES enrollments(id) ON DELETE CASCADE NOT NULL,
  component_id UUID REFERENCES grade_components(id) ON DELETE CASCADE NOT NULL,
  score NUMERIC CHECK (score >= 0),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(enrollment_id, component_id)
);

-- Attendance: daily per enrollment
CREATE TABLE attendance (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  enrollment_id UUID REFERENCES enrollments(id) ON DELETE CASCADE NOT NULL,
  date DATE NOT NULL,
  status TEXT CHECK (status IN ('present', 'absent', 'late', 'excused')) NOT NULL DEFAULT 'present',
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(enrollment_id, date)
);

-- ============================================================
-- Row Level Security (RLS) Policies
-- Teachers can only see/manage their own data
-- ============================================================

ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE grade_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;

-- Students: any authenticated user can manage students
CREATE POLICY "Authenticated users can manage students"
  ON students FOR ALL USING (auth.role() = 'authenticated');

-- Subjects: teachers manage their own subjects
CREATE POLICY "Teachers manage own subjects"
  ON subjects FOR ALL USING (teacher_id = auth.uid());

-- Grade components: accessible if teacher owns the subject
CREATE POLICY "Teachers manage grade components"
  ON grade_components FOR ALL USING (
    subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid())
  );

-- Enrollments: accessible if teacher owns the subject
CREATE POLICY "Teachers manage enrollments"
  ON enrollments FOR ALL USING (
    subject_id IN (SELECT id FROM subjects WHERE teacher_id = auth.uid())
  );

-- Grades: accessible if teacher owns the subject
CREATE POLICY "Teachers manage grades"
  ON grades FOR ALL USING (
    enrollment_id IN (
      SELECT e.id FROM enrollments e
      JOIN subjects s ON e.subject_id = s.id
      WHERE s.teacher_id = auth.uid()
    )
  );

-- Attendance: accessible if teacher owns the subject
CREATE POLICY "Teachers manage attendance"
  ON attendance FOR ALL USING (
    enrollment_id IN (
      SELECT e.id FROM enrollments e
      JOIN subjects s ON e.subject_id = s.id
      WHERE s.teacher_id = auth.uid()
    )
  );
