import express from 'express';
import cors from 'cors';
import { saveService, getServices, deleteService } from './db.js';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// HANYA 3 ENDPOINT yang kita butuh:
app.get('/api/services', getServices);
app.post('/api/services', saveService);
app.delete('/api/services/:id', deleteService);

app.listen(PORT, () => {
  console.log(`🚀 Social Boost API running on http://localhost:${PORT}`);
});