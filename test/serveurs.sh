#!/bin/bash
cd /home/claude/lumora; pgrep -f test/fake.py >/dev/null || (nohup python3 test/fake.py >/tmp/fake.log 2>&1 &); pgrep -f "build/t Dev" >/dev/null || (nohup java -cp build/t Dev build/www test >/tmp/dev.log 2>&1 &); sleep 2
