-- Custom SQL migration file, put your code below! --
CREATE TRIGGER feedback_items_no_update BEFORE UPDATE ON feedback_items
BEGIN SELECT RAISE(ABORT, 'feedback items keep what they got on arrival'); END;
--> statement-breakpoint
CREATE TRIGGER feedback_items_no_delete BEFORE DELETE ON feedback_items
BEGIN SELECT RAISE(ABORT, 'feedback items are never deleted'); END;
