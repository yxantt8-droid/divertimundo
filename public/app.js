const socket = io();

let miJugador = null;
let codigoActual = null;
let jugadoresActuales = [];
let ofertaActual = null;

// ===============================
// UTILIDADES
// ===============================

function cambiarPantalla(idPantalla) {
    document.querySelectorAll(".pantalla").forEach(pantalla => {
        pantalla.classList.remove("activa");
    });

    document.getElementById(idPantalla).classList.add("activa");
}

function obtenerNombre() {
    const nombre = document.getElementById("nombreJugador").value.trim();

    if (nombre === "") {
        alert("Ingresa tu nombre.");
        return null;
    }

    return nombre;
}

function mostrarUnirse() {
    document.getElementById("formUnirse").classList.remove("oculto");
}

function formatoTiempo(segundos) {
    const min = Math.floor(segundos / 60);
    const seg = segundos % 60;

    return `${String(min).padStart(2, "0")}:${String(seg).padStart(2, "0")}`;
}

function iconoRecurso(recurso) {
    const iconos = {
        Cobre: "🪙",
        Café: "☕",
        Tecnología: "💻",
        Maquinaria: "⚙️"
    };

    return iconos[recurso] || "📦";
}

// ===============================
// SONIDOS SIMPLES
// ===============================

function beep(frecuencia = 600, duracion = 120) {
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const oscilador = audioCtx.createOscillator();
        const ganancia = audioCtx.createGain();

        oscilador.connect(ganancia);
        ganancia.connect(audioCtx.destination);

        oscilador.frequency.value = frecuencia;
        oscilador.type = "sine";

        ganancia.gain.setValueAtTime(0.08, audioCtx.currentTime);
        oscilador.start();

        setTimeout(() => {
            oscilador.stop();
            audioCtx.close();
        }, duracion);
    } catch (error) {
        console.log("Sonido no disponible");
    }
}

function sonido(tipo) {
    if (tipo === "inicio") beep(750, 180);
    if (tipo === "mensaje") beep(520, 80);
    if (tipo === "intercambio") beep(900, 120);
    if (tipo === "construccion") beep(1050, 180);
    if (tipo === "final") beep(400, 250);
}

// ===============================
// CREAR / UNIRSE
// ===============================

function crearPartida() {
    const nombre = obtenerNombre();
    if (!nombre) return;

    socket.emit("crearPartida", nombre);
}

function unirsePartida() {
    const nombre = obtenerNombre();
    if (!nombre) return;

    const codigo = document.getElementById("codigoSalaInput").value.trim().toUpperCase();

    if (codigo === "") {
        alert("Ingresa el código de la sala.");
        return;
    }

    socket.emit("unirsePartida", {
        nombre,
        codigo
    });
}

// ===============================
// RESPUESTAS DEL SERVIDOR
// ===============================

socket.on("partidaCreada", (data) => {
    miJugador = data.jugador;
    codigoActual = data.codigo;

    document.getElementById("codigoSala").innerText = codigoActual;
    cambiarPantalla("pantallaSala");
});

socket.on("partidaUnida", (data) => {
    miJugador = data.jugador;
    codigoActual = data.codigo;

    document.getElementById("codigoSala").innerText = codigoActual;
    cambiarPantalla("pantallaSala");
});

socket.on("errorSala", (mensaje) => {
    alert(mensaje);
});

socket.on("actualizarSala", (sala) => {
    codigoActual = sala.codigo;
    jugadoresActuales = sala.jugadores;

    document.getElementById("codigoSala").innerText = sala.codigo;
    document.getElementById("contadorJugadores").innerText =
        `${sala.jugadores.length} / 4`;

    const lista = document.getElementById("listaJugadores");
    lista.innerHTML = "";

    sala.jugadores.forEach(jugador => {
        lista.innerHTML += `
            <div class="jugador-item">
                ${jugador.bandera} <b>${jugador.nombre}</b>
                - ${jugador.pais}
            </div>
        `;
    });
});

socket.on("iniciarJuego", (data) => {
    codigoActual = data.codigo;
    jugadoresActuales = data.jugadores;

    miJugador = jugadoresActuales.find(j => j.id === socket.id);

    if (!miJugador) return;

    document.getElementById("codigoJuego").innerText = codigoActual;
    document.getElementById("tiempoJuego").innerText = formatoTiempo(data.tiempo || 600);

    renderizarMiJugador();
    actualizarJugadoresJuego(jugadoresActuales);
    actualizarSelectJugadores();
    cambiarPantalla("pantallaJuego");
});

// ===============================
// RENDER JUGADOR
// ===============================

function renderizarMiJugador() {
    if (!miJugador) return;

    document.getElementById("banderaPais").innerText = miJugador.bandera;

    document.getElementById("paisJugador").innerText =
        `${miJugador.pais}`;

    document.getElementById("recursoJugador").innerText =
        `Recurso principal: ${miJugador.icono} ${miJugador.recurso}`;

    document.getElementById("proyectoJugador").innerText =
        `${miJugador.proyectoIcono} ${miJugador.proyecto}`;

    document.getElementById("puntosJugador").innerText = miJugador.puntos;

    const requisitos = document.getElementById("requisitosProyecto");
    requisitos.innerHTML = "";

    Object.entries(miJugador.requisitos).forEach(([recurso, cantidad]) => {
        const tengo = miJugador.recursos[recurso] || 0;
        const completo = tengo >= cantidad ? "completo" : "";

        requisitos.innerHTML += `
            <div class="recurso-card ${completo}">
                <span>${iconoRecurso(recurso)}</span>
                ${recurso}
                <br>
                ${tengo} / ${cantidad}
            </div>
        `;
    });

    const inventario = document.getElementById("misRecursos");
    inventario.innerHTML = "";

    Object.entries(miJugador.recursos).forEach(([recurso, cantidad]) => {
        inventario.innerHTML += `
            <div class="recurso-card">
                <span>${iconoRecurso(recurso)}</span>
                ${recurso}
                <br>
                x${cantidad}
            </div>
        `;
    });
}

// ===============================
// JUGADORES / RANKING / MUNDO
// ===============================

function actualizarJugadoresJuego(jugadores) {
    jugadoresActuales = jugadores;

    const contenedor = document.getElementById("jugadoresJuego");
    contenedor.innerHTML = "";

    jugadores.forEach(jugador => {
        const estado = jugador.construido ? "✅ Proyecto construido" : "🏗 En construcción";

        contenedor.innerHTML += `
            <div class="jugador-card">
                <b>${jugador.bandera} ${jugador.nombre}</b>
                <p>País: ${jugador.pais}</p>
                <p>Proyecto: ${jugador.proyectoIcono} ${jugador.proyecto}</p>
                <p>${estado}</p>
                <p>Puntos: ${jugador.puntos}</p>
            </div>
        `;
    });

    actualizarRankingVivo(jugadores);
    actualizarEstadoMundo(jugadores);
    actualizarMapa(jugadores);

    const yo = jugadores.find(j => j.id === socket.id);

    if (yo) {
        miJugador = yo;
        renderizarMiJugador();
    }

    actualizarSelectJugadores();
}

function actualizarRankingVivo(jugadores) {
    const ranking = [...jugadores].sort((a, b) => b.puntos - a.puntos);
    const contenedor = document.getElementById("rankingVivo");

    contenedor.innerHTML = "";

    ranking.forEach((jugador, index) => {
        let medalla = "";

        if (index === 0) medalla = "🥇";
        else if (index === 1) medalla = "🥈";
        else if (index === 2) medalla = "🥉";
        else medalla = "🎮";

        contenedor.innerHTML += `
            <div class="ranking-vivo-item">
                <span>${medalla} ${jugador.bandera} ${jugador.nombre}</span>
                <span>${jugador.puntos}</span>
            </div>
        `;
    });
}

function actualizarEstadoMundo(jugadores) {
    const construidos = jugadores.filter(j => j.construido).length;
    const porcentaje = construidos * 25;

    document.getElementById("progresoMundo").style.width = `${porcentaje}%`;
    document.getElementById("textoMundo").innerText =
        `${porcentaje}% salvado - ${construidos}/4 proyectos construidos`;
}

function actualizarMapa(jugadores) {
    const ids = {
        Perú: "mapaPeru",
        Brasil: "mapaBrasil",
        Japón: "mapaJapon",
        Alemania: "mapaAlemania"
    };

    jugadores.forEach(jugador => {
        const id = ids[jugador.pais];
        if (!id) return;

        const elemento = document.getElementById(id);
        if (!elemento) return;

        if (jugador.construido) {
            elemento.classList.add("construido");
        } else {
            elemento.classList.remove("construido");
        }
    });
}

function actualizarSelectJugadores() {
    const select = document.getElementById("jugadorDestino");
    if (!select || !miJugador) return;

    select.innerHTML = "";

    jugadoresActuales
        .filter(jugador => jugador.id !== socket.id)
        .forEach(jugador => {
            select.innerHTML += `
                <option value="${jugador.id}">
                    ${jugador.bandera} ${jugador.nombre} - ${jugador.pais}
                </option>
            `;
        });
}

// ===============================
// CONSTRUIR PROYECTO
// ===============================

function construirProyecto() {
    if (!codigoActual) return;

    socket.emit("construirProyecto", codigoActual);
}

socket.on("actualizarPuntos", (jugadores) => {
    actualizarJugadoresJuego(jugadores);
});

// ===============================
// CHAT
// ===============================

function enviarMensaje() {
    const input = document.getElementById("mensajeInput");
    const mensaje = input.value.trim();

    if (mensaje === "") return;

    socket.emit("mensajeChat", {
        codigo: codigoActual,
        nombre: miJugador.nombre,
        mensaje
    });

    input.value = "";
}

socket.on("mensajeChat", (data) => {
    const chat = document.getElementById("chatMensajes");

    let clase = "";

    if (data.id === socket.id) {
        clase = "propio";
    }

    if (data.nombre === "Sistema" || data.id === "sistema") {
        clase = "sistema";
    }

    const hora = data.hora ? `<small>${data.hora}</small>` : "";

    chat.innerHTML += `
        <p class="${clase}">
            <b>${data.nombre}:</b> ${data.mensaje}
            <br>
            ${hora}
        </p>
    `;

    chat.scrollTop = chat.scrollHeight;

    if (data.id !== socket.id && data.nombre !== "Sistema") {
        sonido("mensaje");
    }
});

document.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        const activo = document.activeElement;

        if (activo && activo.id === "mensajeInput") {
            enviarMensaje();
        }
    }
});

// ===============================
// INTERCAMBIO
// ===============================

function enviarOferta() {
    if (!codigoActual || !miJugador) return;

    const paraId = document.getElementById("jugadorDestino").value;
    const darRecurso = document.getElementById("darRecurso").value;
    const darCantidad = Number(document.getElementById("darCantidad").value);
    const pedirRecurso = document.getElementById("pedirRecurso").value;
    const pedirCantidad = Number(document.getElementById("pedirCantidad").value);

    if (!paraId) {
        alert("Selecciona un jugador.");
        return;
    }

    if (darCantidad <= 0 || pedirCantidad <= 0) {
        alert("Las cantidades deben ser mayores a 0.");
        return;
    }

    if (miJugador.recursos[darRecurso] < darCantidad) {
        alert("No tienes suficiente recurso para ofrecer.");
        return;
    }

    socket.emit("solicitarIntercambio", {
        codigo: codigoActual,
        paraId,
        darRecurso,
        darCantidad,
        pedirRecurso,
        pedirCantidad
    });
}

socket.on("ofertaRecibida", (oferta) => {
    ofertaActual = oferta;

    document.getElementById("textoOferta").innerHTML = `
        <b>${oferta.deNombre}</b> quiere darte:
        <br><br>
        ${iconoRecurso(oferta.darRecurso)} ${oferta.darRecurso} x${oferta.darCantidad}
        <br><br>
        A cambio pide:
        <br><br>
        ${iconoRecurso(oferta.pedirRecurso)} ${oferta.pedirRecurso} x${oferta.pedirCantidad}
    `;

    document.getElementById("modalOferta").classList.remove("oculto");
    sonido("mensaje");
});

function aceptarOferta() {
    if (!ofertaActual) return;

    socket.emit("aceptarIntercambio", {
        codigo: codigoActual,
        oferta: ofertaActual
    });

    cerrarOferta();
}

function cerrarOferta() {
    ofertaActual = null;
    document.getElementById("modalOferta").classList.add("oculto");
}

socket.on("intercambioExitoso", () => {
    sonido("intercambio");
});

// ===============================
// EVENTOS Y ANIMACIONES
// ===============================

socket.on("eventoAleatorio", (evento) => {
    document.getElementById("eventoTexto").innerText = evento;
});

socket.on("mostrarEventoGrande", (evento) => {
    const overlay = document.getElementById("overlayEvento");
    document.getElementById("textoEventoGrande").innerText = evento;

    overlay.classList.remove("oculto");

    setTimeout(() => {
        overlay.classList.add("oculto");
    }, 3500);
});

socket.on("proyectoConstruido", (data) => {
    sonido("construccion");

    const overlay = document.getElementById("overlayConstruccion");
    const barra = document.getElementById("barraConstruccionInterna");
    const texto = document.getElementById("textoConstruccion");

    texto.innerText = `${data.bandera} ${data.jugador} construyó ${data.proyectoIcono} ${data.proyecto}`;
    barra.style.width = "0%";

    overlay.classList.remove("oculto");

    setTimeout(() => {
        barra.style.width = "100%";
    }, 100);

    setTimeout(() => {
        overlay.classList.add("oculto");
    }, 3200);
});

function mostrarLogro(titulo, texto) {
    const toast = document.getElementById("toastLogro");

    document.getElementById("tituloLogro").innerText = `🏅 ${titulo}`;
    document.getElementById("textoLogro").innerText = texto;

    toast.classList.remove("oculto");

    setTimeout(() => {
        toast.classList.add("oculto");
    }, 3500);
}

socket.on("logroGlobal", (data) => {
    mostrarLogro(data.titulo, data.texto);
});

socket.on("logroPersonal", (data) => {
    mostrarLogro(data.titulo, data.texto);
});

socket.on("sonidoGlobal", (tipo) => {
    sonido(tipo);
});

// ===============================
// CRONÓMETRO
// ===============================

socket.on("actualizarTiempo", (tiempo) => {
    document.getElementById("tiempoJuego").innerText = formatoTiempo(tiempo);
});

// ===============================
// RANKING FINAL
// ===============================

socket.on("rankingFinal", (data) => {
    sonido("final");

    const ranking = data.ranking || [];
    const proyectosConstruidos = data.proyectosConstruidos || 0;
    const intercambiosRealizados = data.intercambiosRealizados || 0;

    const contenedor = document.getElementById("rankingFinal");
    const ganador = document.getElementById("ganadorFinal");
    const estado = document.getElementById("estadoMundoFinal");

    contenedor.innerHTML = "";

    const porcentaje = proyectosConstruidos * 25;

    let mensajeMundo = "";

    if (porcentaje === 100) {
        mensajeMundo = "🌎🎉 ¡El mundo fue salvado por completo!";
    } else if (porcentaje >= 50) {
        mensajeMundo = "🌎 El mundo fue salvado parcialmente.";
    } else {
        mensajeMundo = "🌎 El mundo quedó en riesgo. Faltó cooperación.";
    }

    estado.innerHTML = `
        <h3>${mensajeMundo}</h3>
        <p>${porcentaje}% salvado - ${proyectosConstruidos}/4 proyectos construidos</p>
        <p>🤝 Intercambios realizados: ${intercambiosRealizados}</p>
    `;

    if (ranking.length > 0) {
        ganador.innerHTML = `
            🎉 Ganador: ${ranking[0].bandera} ${ranking[0].nombre}
            <br>
            País: ${ranking[0].pais}
        `;
    }

    ranking.forEach((jugador, index) => {
        let medalla = "";

        if (index === 0) medalla = "🥇";
        else if (index === 1) medalla = "🥈";
        else if (index === 2) medalla = "🥉";
        else medalla = "🎮";

        const construido = jugador.construido ? "✅ Proyecto construido" : "❌ Proyecto incompleto";

        contenedor.innerHTML += `
            <div class="ranking-item">
                ${medalla} ${index + 1}. ${jugador.bandera} ${jugador.nombre}
                - ${jugador.pais}
                <br>
                ${jugador.puntos} puntos
                <br>
                ${construido}
            </div>
        `;
    });

    cambiarPantalla("pantallaRanking");
});