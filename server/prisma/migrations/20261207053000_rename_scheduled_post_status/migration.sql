-- Keep existing scheduled posts while aligning the enum label with the API.
ALTER TYPE "PostStatus" RENAME VALUE 'SCHEDULES' TO 'SCHEDULED';
