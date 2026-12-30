import express from 'express';
import { createWall } from './wall.mjs';

const app = express();
const wall = createWall();
app.disable('x-powered-by');
app.use('/api/marks', wall.api);
app.use(express.static('dist'));
const server = app.listen(Number(process.env.PORT || 3000), process.env.HOST || '127.0.0.1', () => {
  console.log('Portfolio listening on port ' + server.address().port);
});
server.once('close', wall.close);
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close());
