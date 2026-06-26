const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const servidor = http.createServer(app);
const io = new Server(servidor);

app.use(express.static("public"));

const salas = {};

const paisesBase = [
    {
        pais: "Perú",
        bandera: "🇵🇪",
        recurso: "Cobre",
        icono: "🪙",
        proyecto: "Tren Bioceánico",
        proyectoIcono: "🚆",
        construido: false,
        requisitos: { Café: 3, Tecnología: 2, Maquinaria: 4 },
        recursos: { Cobre: 10, Café: 0, Tecnología: 0, Maquinaria: 0 }
    },
    {
        pais: "Brasil",
        bandera: "🇧🇷",
        recurso: "Café",
        icono: "☕",
        proyecto: "Ciudad Sostenible",
        proyectoIcono: "🏙️",
        construido: false,
        requisitos: { Cobre: 3, Tecnología: 3, Maquinaria: 2 },
        recursos: { Cobre: 0, Café: 10, Tecnología: 0, Maquinaria: 0 }
    },
    {
        pais: "Japón",
        bandera: "🇯🇵",
        recurso: "Tecnología",
        icono: "💻",
        proyecto: "Robot de Rescate",
        proyectoIcono: "🤖",
        construido: false,
        requisitos: { Cobre: 2, Café: 3, Maquinaria: 4 },
        recursos: { Cobre: 0, Café: 0, Tecnología: 10, Maquinaria: 0 }
    },
    {
        pais: "Alemania",
        bandera: "🇩🇪",
        recurso: "Maquinaria",
        icono: "⚙️",
        proyecto: "Fábrica Inteligente",
        proyectoIcono: "🏭",
        construido: false,
        requisitos: { Cobre: 4, Café: 2, Tecnología: 3 },
        recursos: { Cobre: 0, Café: 0, Tecnología: 0, Maquinaria: 10 }
    }
];

function generarCodigo() {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let codigo = "";

    for (let i = 0; i < 6; i++) {
        codigo += chars[Math.floor(Math.random() * chars.length)];
    }

    return codigo;
}

function crearSala() {
    let codigo;

    do {
        codigo = generarCodigo();
    } while (salas[codigo]);

    salas[codigo] = {
        codigo,
        jugadores: [],
        iniciado: false,
        finalizado: false,
        tiempo: 600,
        intercambioExtra: 0,
        construccionExtra: 0,
        intercambiosRealizados: 0,
        intervaloTiempo: null,
        intervaloEvento: null
    };

    return codigo;
}

function enviarSala(codigo) {
    const sala = salas[codigo];
    if (!sala) return;

    io.to(codigo).emit("actualizarSala", {
        codigo: sala.codigo,
        jugadores: sala.jugadores,
        iniciado: sala.iniciado,
        tiempo: sala.tiempo
    });
}

function enviarActualizacionJuego(codigo) {
    const sala = salas[codigo];
    if (!sala) return;

    io.to(codigo).emit("actualizarPuntos", sala.jugadores);
    enviarSala(codigo);

    const construidos = sala.jugadores.filter(j => j.construido).length;

    if (construidos === 4 && !sala.finalizado) {
        sala.jugadores.forEach(j => j.puntos += 100);

        io.to(codigo).emit("mensajeChat", {
            nombre: "Sistema",
            mensaje: "🌎 ¡Los 4 proyectos fueron construidos! El mundo fue salvado. Todos ganan +100 puntos.",
            id: "sistema"
        });

        io.to(codigo).emit("logroGlobal", {
            titulo: "Héroes del mundo",
            texto: "Todos los proyectos fueron construidos."
        });

        finalizarSala(codigo);
    }
}

function iniciarTemporizadores(codigo) {
    const sala = salas[codigo];
    if (!sala) return;

    sala.intervaloTiempo = setInterval(() => {
        if (sala.finalizado) return;

        sala.tiempo--;
        io.to(codigo).emit("actualizarTiempo", sala.tiempo);

        if (sala.tiempo <= 0) {
            finalizarSala(codigo);
        }
    }, 1000);

    sala.intervaloEvento = setInterval(() => {
        if (!sala.finalizado) generarEventoAutomatico(codigo);
    }, 60000);
}

function recursoAyudaAProyecto(jugador, recurso) {
    if (jugador.construido) return false;
    return Object.keys(jugador.requisitos).includes(recurso);
}

function generarEventoAutomatico(codigo) {
    const sala = salas[codigo];
    if (!sala || sala.jugadores.length === 0 || sala.finalizado) return;

    sala.intercambioExtra = 0;
    sala.construccionExtra = 0;

    const recursos = ["Cobre", "Café", "Tecnología", "Maquinaria"];

    const eventos = [
        {
            texto: "🤝 Tratado comercial: los intercambios dan +20 puntos extra durante este turno.",
            accion: () => {
                sala.intercambioExtra = 20;
            }
        },
        {
            texto: "📈 Demanda mundial: construir un proyecto da +50 puntos extra.",
            accion: () => {
                sala.construccionExtra = 50;
            }
        },
        {
            texto: "🚢 Nueva ruta marítima: todos reciben +1 recurso aleatorio.",
            accion: () => {
                sala.jugadores.forEach(j => {
                    const recurso = recursos[Math.floor(Math.random() * recursos.length)];
                    j.recursos[recurso] += 1;
                });
            }
        },
        {
            texto: "🌪️ Desastre natural: un país aleatorio pierde 2 recursos principales.",
            accion: () => {
                const elegido = sala.jugadores[Math.floor(Math.random() * sala.jugadores.length)];
                elegido.recursos[elegido.recurso] = Math.max(0, elegido.recursos[elegido.recurso] - 2);
            }
        },
        {
            texto: "⛏️ Descubrimiento minero: Perú recibe +2 Cobre.",
            accion: () => {
                const peru = sala.jugadores.find(j => j.pais === "Perú");
                if (peru) peru.recursos.Cobre += 2;
            }
        },
        {
            texto: "🌾 Buena cosecha: Brasil recibe +2 Café.",
            accion: () => {
                const brasil = sala.jugadores.find(j => j.pais === "Brasil");
                if (brasil) brasil.recursos.Café += 2;
            }
        },
        {
            texto: "🤖 Avance tecnológico: Japón recibe +2 Tecnología.",
            accion: () => {
                const japon = sala.jugadores.find(j => j.pais === "Japón");
                if (japon) japon.recursos.Tecnología += 2;
            }
        },
        {
            texto: "⚙️ Expansión industrial: Alemania recibe +2 Maquinaria.",
            accion: () => {
                const alemania = sala.jugadores.find(j => j.pais === "Alemania");
                if (alemania) alemania.recursos.Maquinaria += 2;
            }
        }
    ];

    const evento = eventos[Math.floor(Math.random() * eventos.length)];
    evento.accion();

    io.to(codigo).emit("eventoAleatorio", evento.texto);
    io.to(codigo).emit("mostrarEventoGrande", evento.texto);
    enviarActualizacionJuego(codigo);
}

function finalizarSala(codigo) {
    const sala = salas[codigo];
    if (!sala || sala.finalizado) return;

    sala.finalizado = true;

    clearInterval(sala.intervaloTiempo);
    clearInterval(sala.intervaloEvento);

    const ranking = [...sala.jugadores].sort((a, b) => b.puntos - a.puntos);
    const proyectosConstruidos = sala.jugadores.filter(j => j.construido).length;

    io.to(codigo).emit("rankingFinal", {
        ranking,
        proyectosConstruidos,
        intercambiosRealizados: sala.intercambiosRealizados
    });
}

io.on("connection", (socket) => {
    console.log("Jugador conectado:", socket.id);

    socket.on("crearPartida", (nombre) => {
        const codigo = crearSala();
        const sala = salas[codigo];

        const jugador = {
            id: socket.id,
            nombre,
            puntos: 0,
            ...JSON.parse(JSON.stringify(paisesBase[0]))
        };

        sala.jugadores.push(jugador);
        socket.join(codigo);
        socket.data.codigoSala = codigo;

        socket.emit("partidaCreada", { codigo, jugador });
        enviarSala(codigo);
    });

    socket.on("unirsePartida", ({ nombre, codigo }) => {
        codigo = codigo.toUpperCase();

        const sala = salas[codigo];

        if (!sala) return socket.emit("errorSala", "La sala no existe.");
        if (sala.iniciado) return socket.emit("errorSala", "La partida ya inició.");
        if (sala.jugadores.length >= 4) return socket.emit("errorSala", "La sala ya está llena.");

        const posicion = sala.jugadores.length;

        const jugador = {
            id: socket.id,
            nombre,
            puntos: 0,
            ...JSON.parse(JSON.stringify(paisesBase[posicion]))
        };

        sala.jugadores.push(jugador);
        socket.join(codigo);
        socket.data.codigoSala = codigo;

        socket.emit("partidaUnida", { codigo, jugador });
        enviarSala(codigo);

        if (sala.jugadores.length === 4) {
            sala.iniciado = true;

            io.to(codigo).emit("iniciarJuego", {
                codigo,
                jugadores: sala.jugadores,
                tiempo: sala.tiempo
            });

            io.to(codigo).emit("mensajeChat", {
                nombre: "Sistema",
                mensaje: "🎮 La partida inició. Negocien recursos, construyan proyectos y salven el mundo.",
                id: "sistema"
            });

            io.to(codigo).emit("sonidoGlobal", "inicio");
            iniciarTemporizadores(codigo);
        }
    });

    socket.on("mensajeChat", ({ codigo, nombre, mensaje }) => {
        io.to(codigo).emit("mensajeChat", {
            nombre,
            mensaje,
            id: socket.id,
            hora: new Date().toLocaleTimeString("es-PE", {
                hour: "2-digit",
                minute: "2-digit"
            })
        });
    });

    socket.on("construirProyecto", (codigo) => {
        const sala = salas[codigo];
        if (!sala || sala.finalizado) return;

        const jugador = sala.jugadores.find(j => j.id === socket.id);
        if (!jugador) return;

        if (jugador.construido) {
            socket.emit("mensajeChat", {
                nombre: "Sistema",
                mensaje: "Ya construiste tu proyecto.",
                id: "sistema"
            });
            return;
        }

        const puedeConstruir = Object.entries(jugador.requisitos).every(
            ([recurso, cantidad]) => jugador.recursos[recurso] >= cantidad
        );

        if (!puedeConstruir) {
            socket.emit("mensajeChat", {
                nombre: "Sistema",
                mensaje: "Todavía no tienes los recursos necesarios para construir tu proyecto.",
                id: "sistema"
            });
            return;
        }

        Object.entries(jugador.requisitos).forEach(([recurso, cantidad]) => {
            jugador.recursos[recurso] -= cantidad;
        });

        const yaConstruidos = sala.jugadores.filter(j => j.construido).length;
        const bonoPrimero = yaConstruidos === 0 ? 80 : 0;

        jugador.construido = true;
        jugador.puntos += 300 + sala.construccionExtra + bonoPrimero;

        let mensaje = `${jugador.nombre} construyó ${jugador.proyectoIcono} ${jugador.proyecto} y ganó 300 puntos.`;

        if (sala.construccionExtra > 0) {
            mensaje += ` Bono de evento: +${sala.construccionExtra}.`;
        }

        if (bonoPrimero > 0) {
            mensaje += " Bono por primer proyecto construido: +80.";
        }

        io.to(codigo).emit("mensajeChat", {
            nombre: "Sistema",
            mensaje,
            id: "sistema"
        });

        io.to(codigo).emit("proyectoConstruido", {
            jugador: jugador.nombre,
            pais: jugador.pais,
            bandera: jugador.bandera,
            proyecto: jugador.proyecto,
            proyectoIcono: jugador.proyectoIcono
        });

        socket.emit("logroPersonal", {
            titulo: "Constructor",
            texto: `Construiste ${jugador.proyecto}.`
        });

        enviarActualizacionJuego(codigo);
    });

    socket.on("solicitarIntercambio", (data) => {
        const sala = salas[data.codigo];
        if (!sala || sala.finalizado) return;

        const emisor = sala.jugadores.find(j => j.id === socket.id);
        const receptor = sala.jugadores.find(j => j.id === data.paraId);

        if (!emisor || !receptor) return;

        const darCantidad = Number(data.darCantidad);
        const pedirCantidad = Number(data.pedirCantidad);

        if (darCantidad <= 0 || pedirCantidad <= 0) return;

        if (emisor.recursos[data.darRecurso] < darCantidad) {
            socket.emit("mensajeChat", {
                nombre: "Sistema",
                mensaje: "No tienes suficientes recursos para enviar esa oferta.",
                id: "sistema"
            });
            return;
        }

        const oferta = {
            idOferta: Date.now().toString(),
            deId: emisor.id,
            deNombre: emisor.nombre,
            paraId: receptor.id,
            darRecurso: data.darRecurso,
            darCantidad,
            pedirRecurso: data.pedirRecurso,
            pedirCantidad
        };

        io.to(receptor.id).emit("ofertaRecibida", oferta);

        socket.emit("mensajeChat", {
            nombre: "Sistema",
            mensaje: "Oferta enviada correctamente.",
            id: "sistema"
        });
    });

    socket.on("aceptarIntercambio", ({ codigo, oferta }) => {
        const sala = salas[codigo];
        if (!sala || sala.finalizado) return;

        const emisor = sala.jugadores.find(j => j.id === oferta.deId);
        const receptor = sala.jugadores.find(j => j.id === oferta.paraId);

        if (!emisor || !receptor) return;

        if (
            emisor.recursos[oferta.darRecurso] < oferta.darCantidad ||
            receptor.recursos[oferta.pedirRecurso] < oferta.pedirCantidad
        ) {
            io.to(codigo).emit("mensajeChat", {
                nombre: "Sistema",
                mensaje: "No se pudo realizar el intercambio por falta de recursos.",
                id: "sistema"
            });
            return;
        }

        const ayudaAlReceptor = recursoAyudaAProyecto(receptor, oferta.darRecurso);
        const ayudaAlEmisor = recursoAyudaAProyecto(emisor, oferta.pedirRecurso);

        emisor.recursos[oferta.darRecurso] -= oferta.darCantidad;
        receptor.recursos[oferta.darRecurso] += oferta.darCantidad;

        receptor.recursos[oferta.pedirRecurso] -= oferta.pedirCantidad;
        emisor.recursos[oferta.pedirRecurso] += oferta.pedirCantidad;

        let puntosEmisor = ayudaAlEmisor ? 40 : 10;
        let puntosReceptor = ayudaAlReceptor ? 40 : 10;

        puntosEmisor += sala.intercambioExtra;
        puntosReceptor += sala.intercambioExtra;

        emisor.puntos += puntosEmisor;
        receptor.puntos += puntosReceptor;
        sala.intercambiosRealizados++;

        io.to(codigo).emit("mensajeChat", {
            nombre: "Sistema",
            mensaje: `${emisor.nombre} y ${receptor.nombre} hicieron un intercambio. ${emisor.nombre} gana ${puntosEmisor} puntos y ${receptor.nombre} gana ${puntosReceptor} puntos.`,
            id: "sistema"
        });

        io.to(codigo).emit("intercambioExitoso", {
            de: emisor.nombre,
            para: receptor.nombre
        });

        if (sala.intercambiosRealizados === 1) {
            io.to(codigo).emit("logroGlobal", {
                titulo: "Primer intercambio",
                texto: "La negociación entre países acaba de comenzar."
            });
        }

        enviarActualizacionJuego(codigo);
    });

    socket.on("disconnect", () => {
        const codigo = socket.data.codigoSala;

        if (!codigo || !salas[codigo]) return;

        const sala = salas[codigo];

        sala.jugadores = sala.jugadores.filter(j => j.id !== socket.id);

        if (sala.jugadores.length === 0) {
            clearInterval(sala.intervaloTiempo);
            clearInterval(sala.intervaloEvento);
            delete salas[codigo];
        } else {
            enviarSala(codigo);
        }

        console.log("Jugador desconectado:", socket.id);
    });
});

const PORT = process.env.PORT || 3000;

servidor.listen(PORT, () => {
    console.log(`Servidor corriendo en el puerto ${PORT}`);
});