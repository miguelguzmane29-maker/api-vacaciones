import express from 'express';
import cors from 'cors';
import pg from 'pg';
import 'dotenv/config';

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

// 1. Agregar empleados (para el Front / Dashboard)
app.post('/api/dias-libres', async (req, res) => {
  const { email, vacation_days, sick_days } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO public.dias_libres (email, vacation_days, sick_days)
       VALUES ($1, $2, $3)
       RETURNING id, email, vacation_days, sick_days`,
      [email, Number(vacation_days ?? 12), Number(sick_days ?? 5)]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Listar empleados (para mostrar la tabla en el Dashboard)
app.get('/api/dias-libres', async (_req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, email, vacation_days, sick_days FROM public.dias_libres ORDER BY id ASC'
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Consultar días disponibles (reemplaza "Obtener días libres" en n8n)
app.get('/api/dias-libres/:email', async (req, res) => {
  const email = decodeURIComponent(req.params.email);
  try {
    const result = await pool.query(
      'SELECT id, email, vacation_days, sick_days FROM public.dias_libres WHERE email = $1',
      [email]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Empleado no encontrado' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Actualizar / restar días una vez autorizados (reemplaza "Restar días de vacaciones" en n8n)
app.patch('/api/dias-libres/:email/restar', async (req, res) => {
  const email = decodeURIComponent(req.params.email);
  const dias = Number(req.body.dias);

  if (!Number.isInteger(dias) || dias <= 0) {
    return res.status(400).json({ error: 'El campo "dias" debe ser un entero mayor a 0' });
  }

  try {
    const result = await pool.query(
      `UPDATE public.dias_libres
       SET vacation_days = vacation_days - $1
       WHERE email = $2 AND vacation_days >= $1
       RETURNING id, email, vacation_days, sick_days`,
      [dias, email]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Empleado no encontrado o vacation_days insuficientes' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(process.env.PORT || 3000, () => {
  console.log(`API corriendo en http://localhost:${process.env.PORT || 3000}`);
});