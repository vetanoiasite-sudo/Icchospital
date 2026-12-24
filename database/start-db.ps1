# Starts the project-local MySQL (port 3307, localhost only, data in database/.mysql/data)
& 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqld.exe' --no-defaults --console --basedir='C:\Program Files\MySQL\MySQL Server 8.4' --datadir="$PSScriptRoot\.mysql\data" --port=3307 --bind-address=127.0.0.1 --mysqlx=OFF --character-set-server=utf8mb4
