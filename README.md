# RutaControl – Front-end de seguimiento de pedidos y rutas

## Descripción
Prototipo funcional de la Fase 2. Implementa la capa de presentación con React y CSS responsive. Los datos se cargan desde `src/data.json` y las operaciones se mantienen en memoria durante la sesión.


## Ejecución local
1. Ejecutar `npm install`.
2. Ejecutar `npm run dev`.
3. Abrir la dirección local que muestra Vite (normalmente http://localhost:5173).

## Acceso demostrativo
- Correo: `operador@rutacontrol.com`
- Contraseña: `demo123`

## Funcionalidades implementadas
- Inicio de sesión demostrativo con validación de correo y longitud mínima de contraseña.
- Panel de indicadores por estado.
- Listado, búsqueda y filtro de pedidos.
- Creación y edición de pedidos con campos obligatorios.
- Asignación de repartidores y validación de capacidad activa.
- Actualización de estados respetando las transiciones definidas.
- Historial cronológico de eventos.
- Registro, activación y desactivación de repartidores.
- Diseño adaptable a escritorio, tableta y móvil.

## Estructura
```text
seguimiento_pedidos_frontend/
├── index.html
├── package.json
├── README.md
└── src/
    ├── App.jsx
    ├── data.json
    ├── main.jsx
    └── styles.css
```

## Pruebas manuales sugeridas
1. Iniciar sesión con los datos demostrativos.
2. Crear un pedido sin cliente o destino y verificar que el navegador impida el envío.
3. Crear un pedido completo y verificar que aparezca como Pendiente.
4. Asignar un repartidor activo y comprobar el cambio a Asignado.
5. Intentar asignar pedidos por encima de la capacidad del repartidor.
6. Cambiar de Asignado a En tránsito y luego a Entregado.
7. Consultar el historial y comprobar que se agreguen eventos.
8. Buscar por código, cliente o destino y filtrar por estado.
9. Abrir la aplicación en una ventana estrecha para comprobar la adaptación móvil.

## Alcance y limitaciones
Este entregable corresponde al front-end de demostración. No contiene API REST real, autenticación segura, persistencia en PostgreSQL ni seguimiento GPS. Los cambios se pierden al recargar la página. La conexión con backend, base de datos y despliegue público queda para las fases correspondientes. No usar las credenciales demostrativas en un entorno productivo.
