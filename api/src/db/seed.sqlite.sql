PRAGMA foreign_keys = ON;

INSERT OR IGNORE INTO contactos (id, email, telefono, direccion) VALUES
  (1, 'coop@quebrada.org', '+54 9 388 4000001', 'Ruta 9 Km 42, Tilcara'),
  (2, 'maria@ejemplo.com', '+54 9 388 4000002', 'Av. Belgrano 320, San Salvador de Jujuy');

INSERT OR IGNORE INTO cooperativas (id, nombre, contacto_id, activa) VALUES
  (1, 'Cooperativa Quebrada Norte', 1, 1);

INSERT OR IGNORE INTO clientes (id, nombre, contacto_id) VALUES
  (4, 'María Gómez', 2);

INSERT OR IGNORE INTO productos (id, "cooperativaId", nombre, unidad_medida, precio, stock, activo) VALUES
  (10, 1, 'Quinoa orgánica', 'kg', 10.01, 5, 1),
  (12, 1, 'Miel de montaña', 'frasco', 15.00, 10, 1),
  (15, 1, 'Papa andina morada', 'kg', 8.50, 0, 1),
  (16, 1, 'Charqui artesanal', 'paquete', 22.00, 4, 0);
