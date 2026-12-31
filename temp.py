"""
Library Management System - DBMS Mini Project
=============================================
Run in VS Code:  open this file and press the "Run Python File" button
                 (or in the terminal:  python library_management.py)

No installation needed - uses Python's built-in sqlite3 module.
It creates library.db, loads sample data, and prints every output
used in the report (table structures, sample data, 8 queries,
trigger check and constraint tests).
"""

import sqlite3
import os

DB_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "library.db")

# ---------------------------------------------------------------
# DDL: tables, triggers, view
# ---------------------------------------------------------------
SCHEMA_SQL = """
DROP VIEW    IF EXISTS CurrentlyIssuedBooks;
DROP TABLE   IF EXISTS IssueRecords;
DROP TABLE   IF EXISTS Books;
DROP TABLE   IF EXISTS Authors;
DROP TABLE   IF EXISTS Publishers;
DROP TABLE   IF EXISTS Members;
DROP TABLE   IF EXISTS Staff;

CREATE TABLE Publishers (
    publisher_id    INTEGER PRIMARY KEY AUTOINCREMENT,
    publisher_name  TEXT NOT NULL,
    address         TEXT,
    contact_email   TEXT UNIQUE
);

CREATE TABLE Authors (
    author_id       INTEGER PRIMARY KEY AUTOINCREMENT,
    author_name     TEXT NOT NULL,
    nationality     TEXT
);

CREATE TABLE Staff (
    staff_id        INTEGER PRIMARY KEY AUTOINCREMENT,
    staff_name      TEXT NOT NULL,
    role            TEXT NOT NULL CHECK (role IN ('Librarian','Assistant','Admin')),
    email           TEXT UNIQUE NOT NULL
);

CREATE TABLE Members (
    member_id       INTEGER PRIMARY KEY AUTOINCREMENT,
    member_name     TEXT NOT NULL,
    email           TEXT UNIQUE NOT NULL,
    phone           TEXT,
    membership_type TEXT NOT NULL DEFAULT 'Basic' CHECK (membership_type IN ('Basic','Premium')),
    join_date       DATE NOT NULL DEFAULT (DATE('now'))
);

CREATE TABLE Books (
    book_id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title            TEXT NOT NULL,
    isbn             TEXT UNIQUE NOT NULL,
    author_id        INTEGER NOT NULL,
    publisher_id     INTEGER NOT NULL,
    genre            TEXT,
    price            REAL NOT NULL CHECK (price > 0),
    total_copies     INTEGER NOT NULL CHECK (total_copies >= 0),
    available_copies INTEGER NOT NULL DEFAULT 0 CHECK (available_copies >= 0),
    FOREIGN KEY (author_id)    REFERENCES Authors(author_id),
    FOREIGN KEY (publisher_id) REFERENCES Publishers(publisher_id)
);

CREATE TABLE IssueRecords (
    issue_id     INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id      INTEGER NOT NULL,
    member_id    INTEGER NOT NULL,
    staff_id     INTEGER NOT NULL,
    issue_date   DATE NOT NULL DEFAULT (DATE('now')),
    due_date     DATE NOT NULL,
    return_date  DATE,
    fine_amount  REAL NOT NULL DEFAULT 0 CHECK (fine_amount >= 0),
    FOREIGN KEY (book_id)   REFERENCES Books(book_id),
    FOREIGN KEY (member_id) REFERENCES Members(member_id),
    FOREIGN KEY (staff_id)  REFERENCES Staff(staff_id)
);

-- Trigger 1: book issued -> available copies decrease
CREATE TRIGGER trg_after_issue
AFTER INSERT ON IssueRecords
BEGIN
    UPDATE Books
    SET available_copies = available_copies - 1
    WHERE book_id = NEW.book_id;
END;

-- Trigger 2: book returned -> available copies increase
CREATE TRIGGER trg_after_return
AFTER UPDATE OF return_date ON IssueRecords
WHEN OLD.return_date IS NULL AND NEW.return_date IS NOT NULL
BEGIN
    UPDATE Books
    SET available_copies = available_copies + 1
    WHERE book_id = NEW.book_id;
END;

-- View: books that are currently issued (not yet returned)
CREATE VIEW CurrentlyIssuedBooks AS
SELECT
    ir.issue_id,
    b.title        AS book_title,
    m.member_name,
    s.staff_name   AS issued_by,
    ir.issue_date,
    ir.due_date
FROM IssueRecords ir
JOIN Books   b ON ir.book_id   = b.book_id
JOIN Members m ON ir.member_id = m.member_id
JOIN Staff   s ON ir.staff_id  = s.staff_id
WHERE ir.return_date IS NULL;
"""

# ---------------------------------------------------------------
# DML: sample data
# ---------------------------------------------------------------
DATA_SQL = """
INSERT INTO Publishers (publisher_name, address, contact_email) VALUES
('Penguin Random House', '1745 Broadway, New York, USA', 'contact@penguinrh.com'),
('HarperCollins',        '195 Broadway, New York, USA',  'info@harpercollins.com'),
('Pearson Education',    'Noida, Uttar Pradesh, India',  'support@pearson.co.in'),
('O''Reilly Media',      'Sebastopol, California, USA',  'orders@oreilly.com'),
('S. Chand Publishing',  'Daryaganj, New Delhi, India',  'help@schandpub.com');

INSERT INTO Authors (author_name, nationality) VALUES
('George Orwell',      'British'),
('Yuval Noah Harari',  'Israeli'),
('Robert C. Martin',   'American'),
('Chetan Bhagat',      'Indian'),
('Thomas H. Cormen',   'American'),
('Agatha Christie',    'British'),
('A.P.J. Abdul Kalam', 'Indian');

INSERT INTO Staff (staff_name, role, email) VALUES
('Meera Kapoor', 'Librarian', 'meera.kapoor@bpitlib.edu'),
('Rohan Verma',  'Assistant', 'rohan.verma@bpitlib.edu'),
('Sanya Thomas', 'Admin',     'sanya.thomas@bpitlib.edu');

INSERT INTO Members (member_name, email, phone, membership_type, join_date) VALUES
('Adhiseem Pandey', 'adhiseem.p@example.com',  '9810000001', 'Premium', '2024-07-10'),
('Isha Malhotra',   'isha.m@example.com',      '9810000002', 'Basic',   '2024-08-01'),
('Kabir Singh',     'kabir.s@example.com',     '9810000003', 'Basic',   '2024-08-15'),
('Neha Sharma',     'neha.sharma@example.com', '9810000004', 'Premium', '2024-09-02'),
('Aryan Gupta',     'aryan.g@example.com',     '9810000005', 'Basic',   '2025-01-12'),
('Priya Nair',      'priya.n@example.com',     '9810000006', 'Premium', '2025-02-20'),
('Devansh Rao',     'devansh.r@example.com',   '9810000007', 'Basic',   '2025-03-05'),
('Fatima Sheikh',   'fatima.s@example.com',    '9810000008', 'Basic',   '2025-04-18');

INSERT INTO Books (title, isbn, author_id, publisher_id, genre, price, total_copies, available_copies) VALUES
('1984',                            '978-0451524935', 1, 1, 'Dystopian Fiction', 399.00,  5, 5),
('Animal Farm',                     '978-0451526342', 1, 1, 'Political Satire',  249.00,  4, 4),
('Sapiens: A Brief History',        '978-0062316097', 2, 2, 'Non-Fiction',       599.00,  6, 6),
('Clean Code',                      '978-0132350884', 3, 4, 'Computer Science',  899.00,  3, 3),
('The Clean Coder',                 '978-0137081073', 3, 4, 'Computer Science',  749.00,  2, 2),
('Half Girlfriend',                 '978-8129135728', 4, 5, 'Fiction',           199.00,  5, 5),
('Introduction to Algorithms',      '978-0262033848', 5, 4, 'Computer Science',  1299.00, 4, 4),
('Murder on the Orient Express',    '978-0062693662', 6, 2, 'Mystery',           349.00,  3, 3),
('And Then There Were None',        '978-0062073488', 6, 2, 'Mystery',           299.00,  4, 4),
('Database System Concepts',        '978-0078022159', 5, 3, 'Computer Science',  999.00,  5, 5),
('Wings of Fire: An Autobiography', '978-8173711466', 7, 3, 'Autobiography',     275.00,  4, 4);
"""

# (book_id, member_id, staff_id, issue_date, due_date, return_date, fine)
RETURNED_ISSUES = [
    (1, 1, 1, '2025-08-01', '2025-08-15', '2025-08-14', 0),
    (3, 2, 1, '2025-08-03', '2025-08-17', '2025-08-20', 15),
    (4, 3, 2, '2025-08-05', '2025-08-19', '2025-08-19', 0),
    (6, 4, 2, '2025-08-06', '2025-08-20', '2025-08-25', 25),
    (7, 1, 1, '2025-08-10', '2025-08-24', '2025-08-24', 0),
    (8, 5, 3, '2025-08-12', '2025-08-26', '2025-09-02', 35),
    (2, 6, 1, '2025-08-15', '2025-08-29', '2025-08-28', 0),
    (9, 7, 2, '2025-08-18', '2025-09-01', '2025-09-01', 0),
    (10, 8, 1, '2025-08-20', '2025-09-03', '2025-09-05', 10),
]
# (book_id, member_id, staff_id, issue_date, due_date)  -> still with members
CURRENT_ISSUES = [
    (5, 2, 2, '2025-09-05', '2025-09-19'),
    (1, 3, 1, '2025-09-08', '2025-09-22'),
    (3, 4, 3, '2025-09-10', '2025-09-24'),
    (7, 6, 1, '2025-09-11', '2025-09-25'),
    (4, 7, 2, '2025-09-12', '2025-09-26'),
    (9, 8, 1, '2025-09-14', '2025-09-28'),
]

# ---------------------------------------------------------------
# Queries (joins, subqueries, aggregates, view, trigger check)
# ---------------------------------------------------------------
QUERIES = [
    ("Q1: Currently issued books (Multi-table JOIN)", """
        SELECT ir.issue_id, b.title AS book_title, m.member_name,
               s.staff_name AS issued_by, ir.issue_date, ir.due_date
        FROM IssueRecords ir
        JOIN Books   b ON ir.book_id   = b.book_id
        JOIN Members m ON ir.member_id = m.member_id
        JOIN Staff   s ON ir.staff_id  = s.staff_id
        WHERE ir.return_date IS NULL
        ORDER BY ir.due_date;"""),

    ("Q2: Book catalogue with author & publisher (JOIN)", """
        SELECT b.book_id, b.title, a.author_name, p.publisher_name,
               b.genre, b.available_copies, b.total_copies
        FROM Books b
        JOIN Authors    a ON b.author_id    = a.author_id
        JOIN Publishers p ON b.publisher_id = p.publisher_id
        ORDER BY b.title;"""),

    ("Q3: Books never issued (Subquery)", """
        SELECT title, genre
        FROM Books
        WHERE book_id NOT IN (SELECT DISTINCT book_id FROM IssueRecords);"""),

    ("Q4: Members with above-average fine (Subquery + GROUP BY/HAVING)", """
        SELECT m.member_name, SUM(ir.fine_amount) AS total_fine
        FROM Members m
        JOIN IssueRecords ir ON m.member_id = ir.member_id
        GROUP BY m.member_id
        HAVING SUM(ir.fine_amount) > (
            SELECT AVG(fine_amount) FROM IssueRecords WHERE fine_amount > 0
        );"""),

    ("Q5: Genre-wise book count & average price (GROUP BY/HAVING)", """
        SELECT genre, COUNT(*) AS num_books, ROUND(AVG(price), 2) AS avg_price
        FROM Books
        GROUP BY genre
        HAVING COUNT(*) > 1
        ORDER BY num_books DESC;"""),

    ("Q6: Member-wise books borrowed & fines (Aggregate + LEFT JOIN)", """
        SELECT m.member_name, m.membership_type,
               COUNT(ir.issue_id) AS books_borrowed,
               COALESCE(SUM(ir.fine_amount), 0) AS total_fine_paid
        FROM Members m
        LEFT JOIN IssueRecords ir ON m.member_id = ir.member_id
        GROUP BY m.member_id
        ORDER BY total_fine_paid DESC;"""),

    ("Q7: Output of VIEW CurrentlyIssuedBooks", """
        SELECT * FROM CurrentlyIssuedBooks;"""),

    ("Q8: Trigger effect - available copies after all transactions", """
        SELECT book_id, title, total_copies, available_copies
        FROM Books
        ORDER BY book_id;"""),
]


# ---------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------
def print_table(title, columns, rows):
    """Pretty-print a result set as a text table."""
    print(f"\n=== {title} ===")
    str_rows = [["" if v is None else str(v) for v in r] for r in rows]
    widths = [max(len(str(c)), *(len(r[i]) for r in str_rows)) if str_rows else len(str(c))
              for i, c in enumerate(columns)]
    line = "+-" + "-+-".join("-" * w for w in widths) + "-+"
    print(line)
    print("| " + " | ".join(str(c).ljust(w) for c, w in zip(columns, widths)) + " |")
    print(line)
    for r in str_rows:
        print("| " + " | ".join(v.ljust(w) for v, w in zip(r, widths)) + " |")
    print(line)
    print(f"({len(rows)} row{'s' if len(rows) != 1 else ''})")


def run_query(cur, title, sql):
    cur.execute(sql)
    cols = [d[0] for d in cur.description]
    print_table(title, cols, cur.fetchall())


def constraint_tests(conn):
    """Try invalid inserts - each one SHOULD fail (proves constraints work)."""
    print("\n" + "=" * 60)
    print("CONSTRAINT TESTS (each insert below should be REJECTED)")
    print("=" * 60)
    tests = [
        ("Duplicate ISBN (UNIQUE)",
         "INSERT INTO Books (title,isbn,author_id,publisher_id,genre,price,total_copies,available_copies) "
         "VALUES ('Dup','978-0451524935',1,1,'X',100,1,1)"),
        ("Price = 0 (CHECK price > 0)",
         "INSERT INTO Books (title,isbn,author_id,publisher_id,genre,price,total_copies,available_copies) "
         "VALUES ('Free','111-1111111111',1,1,'X',0,1,1)"),
        ("Invalid book_id (FOREIGN KEY)",
         "INSERT INTO IssueRecords (book_id,member_id,staff_id,issue_date,due_date) "
         "VALUES (999,1,1,'2025-10-01','2025-10-15')"),
        ("Invalid membership_type (CHECK)",
         "INSERT INTO Members (member_name,email,membership_type) VALUES ('Test','t@x.com','Gold')"),
        ("NULL title (NOT NULL)",
         "INSERT INTO Books (title,isbn,author_id,publisher_id,price,total_copies) "
         "VALUES (NULL,'222-2222222222',1,1,100,1)"),
    ]
    for name, sql in tests:
        try:
            conn.execute(sql)
            conn.rollback()
            print(f"  [FAIL] {name}: insert was accepted (unexpected)")
        except sqlite3.IntegrityError as e:
            conn.rollback()
            print(f"  [PASS] {name}: rejected -> {e}")


# ---------------------------------------------------------------
# Main
# ---------------------------------------------------------------
def main():
    if os.path.exists(DB_FILE):
        os.remove(DB_FILE)

    conn = sqlite3.connect(DB_FILE)
    conn.execute("PRAGMA foreign_keys = ON")   # enforce FOREIGN KEYs
    cur = conn.cursor()

    # 1. Create schema (DDL)
    cur.executescript(SCHEMA_SQL)

    # 2. Insert sample data (DML)
    cur.executescript(DATA_SQL)

    # Issue records: insert first, then set return_date so the triggers fire
    for (book, member, staff, issue, due, ret, fine) in RETURNED_ISSUES:
        cur.execute("INSERT INTO IssueRecords (book_id,member_id,staff_id,issue_date,due_date) "
                    "VALUES (?,?,?,?,?)", (book, member, staff, issue, due))
        cur.execute("UPDATE IssueRecords SET return_date=?, fine_amount=? WHERE issue_id=?",
                    (ret, fine, cur.lastrowid))
    for (book, member, staff, issue, due) in CURRENT_ISSUES:
        cur.execute("INSERT INTO IssueRecords (book_id,member_id,staff_id,issue_date,due_date) "
                    "VALUES (?,?,?,?,?)", (book, member, staff, issue, due))
    conn.commit()
    print(f"Database created: {DB_FILE}")

    # 3. Table structures
    print("\n" + "=" * 60)
    print("TABLE STRUCTURES")
    print("=" * 60)
    for t in ["Publishers", "Authors", "Staff", "Members", "Books", "IssueRecords"]:
        cur.execute(f"PRAGMA table_info({t})")
        print_table(f"Structure of {t}",
                    ["cid", "name", "type", "notnull", "dflt_value", "pk"], cur.fetchall())

    # 4. Sample data
    print("\n" + "=" * 60)
    print("SAMPLE DATA")
    print("=" * 60)
    for t in ["Publishers", "Authors", "Staff", "Members", "Books", "IssueRecords"]:
        cur.execute(f"SELECT * FROM {t}")
        cols = [d[0] for d in cur.description]
        print_table(f"Data in {t}", cols, cur.fetchall())

    # 5. The 8 queries
    print("\n" + "=" * 60)
    print("QUERY OUTPUTS")
    print("=" * 60)
    for title, sql in QUERIES:
        run_query(cur, title, sql)

    # 6. Constraint tests
    constraint_tests(conn)

    conn.close()
    print("\nDone. Open library.db in 'DB Browser for SQLite' or the VS Code "
          "'SQLite Viewer' extension to take screenshots for the report.")


if __name__ == "__main__":
    main()