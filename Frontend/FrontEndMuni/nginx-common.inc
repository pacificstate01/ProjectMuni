# Shared by the HTTP and HTTPS server blocks in nginx.conf

server_tokens off;

# === Security Headers ===
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;

# === API: proxied to the backend on the Docker network ===
# Docker's DNS: re-resolve "backend" so a recreated backend container (new IP)
# is picked up without restarting nginx.
resolver 127.0.0.11 valid=10s ipv6=off;

location ^~ /api/ {
    set $backend_upstream http://backend:8000;
    proxy_pass $backend_upstream;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;

    client_max_body_size 150m;  # a full form with its attachments (10 MB per file)
    proxy_read_timeout 120s;
    proxy_send_timeout 120s;
}

# === React app ===
location / {
    try_files $uri $uri/ /index.html;
}

# Cache static assets
location ~* \.(?:css|js|jpg|jpeg|png|svg|ico|woff|woff2|ttf|eot)$ {
    expires 30d;
    add_header Cache-Control "public, no-transform";
    add_header X-Content-Type-Options "nosniff" always;
}

# Ignore cache for HTML
location ~* \.(?:manifest|appcache|html?|xml|json)$ {
    expires -1;
}

# Block access to hidden files
location ~ /\. {
    deny all;
    access_log off;
    log_not_found off;
}
