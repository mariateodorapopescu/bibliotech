// Test de incarcare cu k6 (https://k6.io). Rulare:
//   k6 run -e BASE=http://localhost:8080 -e USER=ana -e PASS='Test1234!' loadtest/k6-smoke.js
// Fiecare utilizator virtual se logheaza o data (cookie-urile se tin singure), apoi citeste catalogul,
// recomandarile si statisticile. Pragurile de mai jos fac testul sa pice daca p95 depaseste 500 ms.
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 50 },
    { duration: '1m', target: 200 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};

const BASE = __ENV.BASE || 'http://localhost:8080';

export default function () {
  const login = http.post(`${BASE}/api/auth/login`,
    JSON.stringify({ username: __ENV.USER || 'ana', password: __ENV.PASS || 'Test1234!' }),
    { headers: { 'Content-Type': 'application/json' } });
  check(login, { 'login 200': r => r.status === 200 });

  for (let i = 0; i < 5; i++) {
    check(http.get(`${BASE}/api/books?page=0&size=12`), { 'catalog 200': r => r.status === 200 });
    check(http.get(`${BASE}/api/me/recommendations`), { 'recomandari 200': r => r.status === 200 });
    check(http.get(`${BASE}/api/me/stats`), { 'statistici 200': r => r.status === 200 });
    sleep(1 + Math.random() * 2);
  }
}
