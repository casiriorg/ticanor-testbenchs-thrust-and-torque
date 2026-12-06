import subprocess, os
D = 'dot/'; F = 'fig/'
COMMON = 'graph [fontname="Liberation Sans", fontsize=13, bgcolor="white", pad=0.25, nodesep=0.35, ranksep=0.45];\n node [fontname="Liberation Sans", fontsize=12, shape=box, style="rounded,filled", fillcolor="white", color="#444444", penwidth=1.2, margin="0.15,0.07"];\n edge [fontname="Liberation Sans", fontsize=10.5, color="#555555", arrowsize=0.7];\n'
G = {}
G['dg_arquitectura'] = '''digraph G { rankdir=TB; newrank=true; %s
 subgraph cluster_mec { label="Subsistema mecánico"; style="rounded,filled"; fillcolor="#f2f2f2"; color="#999999";
   prop [label="Hélice"]; mot [label="Motor BLDC"]; head [label="Cabezal de medición\\n(A, B, C, D en ASA)"]; frame [label="Bastidor 2020"]; }
 subgraph cluster_sen { label="Sensado"; style="rounded,filled"; fillcolor="#f2f2f2"; color="#999999";
   lc1 [label="Celda de empuje\\n10 kg"]; lc2 [label="Celda de torque\\n10 kg"]; hx1 [label="HX711 #1"]; hx2 [label="HX711 #2"]; mpu [label="MPU6050\\n(I2C)"]; ir [label="Sensor IR\\nde RPM"]; pm [label="PM03D\\nV, I (I2C)"]; }
 subgraph cluster_acq { label="Adquisición y actuación"; style="rounded,filled"; fillcolor="#f2f2f2"; color="#999999";
   nano [label="Arduino Nano\\nATmega328P\\nfirmware ThrustBench"]; stop [label="Paro físico\\n2 NC", fillcolor="#fbe3e3"]; esc [label="ESC AMPX 40A"]; bat [label="Batería hasta 6S\\n+ corte + fusible"]; }
 subgraph cluster_pc { label="PC (Ticanor Testbench)"; style="rounded,filled"; fillcolor="#f2f2f2"; color="#999999";
   core [label="Núcleo tb-core (Rust)\\nsesión, seguridad,\\ngrabación, análisis"]; ui [label="Interfaz React\\n(Tauri)"]; disk [label="Grabaciones\\nCSV + JSON", shape=folder]; py [label="Python / Jupyter\\npostprocesamiento"]; }
 prop -> mot [dir=none]; mot -> head [label="T, Q"]; head -> lc1; head -> lc2; head -> frame [label="reacción"];
 lc1 -> hx1 [label="mV"]; lc2 -> hx2 [label="mV"]; hx1 -> nano [label="24 bit"]; hx2 -> nano; mpu -> nano [label="I2C"]; pm -> nano [label="I2C"]; ir -> nano [label="D2, A3"];
 nano -> stop [label="PWM D9 (D10)", color="#b03030", fontcolor="#b03030"]; stop -> esc [color="#b03030"]; bat -> pm; pm -> esc; esc -> mot [label="3 fases"];
 nano -> core [label="USB serie\\n500 kBd", dir=both]; core -> ui [dir=both, label="eventos /\\ncomandos"]; core -> disk; disk -> py; disk -> ui [style=dashed, label="reproducción"];
}''' % COMMON
G['dg_energia'] = '''digraph G { rankdir=TB; ranksep=0.3; %s
 bat [label="Batería\\nP_bat = V · I"]; esc [label="ESC\\nη_ESC"]; mot [label="Motor\\nη_m = Q·ω / P_e"]; prop [label="Hélice\\nFM = P_ideal / (Q·ω)"]; air [label="Flujo de aire\\nP_ideal = T^1.5 / √(2ρA)", shape=ellipse];
 bat -> esc [label="P_e (eléctrica)"]; esc -> mot [label="P_e,m (trifásica)"]; mot -> prop [label="P_mec = Q · ω"]; prop -> air [label="T"];
 meas [label="Medido en el banco:\\nT, Q (celdas)\\nω (IR), V, I (PM03D)", shape=note, fillcolor="#f7f7f7"];
 meas -> mot [style=dotted, arrowhead=none]; meas -> prop [style=dotted, arrowhead=none];
}''' % COMMON
G['dg_flujo_datos'] = '''digraph G { rankdir=TB; %s ranksep=0.35;
 subgraph cluster_fw { label="Firmware (Arduino Nano)"; style="rounded,filled"; fillcolor="#f2f2f2"; color="#999999";
   hx [label="HX711 listo (DOUT bajo)"]; lcs [label="LoadCellSensor::poll()\\nlectura no bloqueante 24 bit"]; fw [label="FrameWriter: trama Data\\n(timeUs, canal, raw) + CRC16 + COBS"]; }
 subgraph cluster_core { label="Núcleo tb-core (PC)"; style="rounded,filled"; fillcolor="#f2f2f2"; color="#999999";
   tr [label="SerialTransport\\n(lectura de bytes)"]; ses [label="Hilo de sesión: decodifica,\\ndesenrolla el tiempo, aplica\\nvalor = (raw − offset) / scale"]; tick [label="Bench tick 50 Hz: seguridad,\\nperfiles, cola del grabador"]; rec [label="Hilo grabador\\ndata.csv.partial → data.csv"]; }
 subgraph cluster_ui { label="Interfaz"; style="rounded,filled"; fillcolor="#f2f2f2"; color="#999999";
   lb [label="liveBuffer\\n(fuera del estado React)"]; ch [label="Gráficas Monitor"]; }
 files [label="Carpeta de grabación\\ndata.csv, session.json, setup.json", shape=folder];
 an [label="Grabaciones (app) y\\nnotebooks Python"];
 hx -> lcs -> fw; fw -> tr [label="USB 500 kBd"]; tr -> ses -> tick; tick -> lb [label="evento samples"]; lb -> ch; tick -> rec; rec -> files; files -> an;
}''' % COMMON
G['dg_firmware'] = '''digraph G { rankdir=TB; %s ranksep=0.32;
 st [label="Encendido / reinicio por DTR", shape=oval, fillcolor="#f2f2f2"];
 cfg [label="ConfigStore: leer EEPROM\\n(magia, versión, CRC); si falla, valores por defecto"];
 init [label="Iniciar HX711, PWM Timer1 (D9)\\nsalida DESARMADA, pulso mínimo"];
 loop [label="loop()", shape=oval, fillcolor="#f2f2f2"];
 rx [label="Leer bytes disponibles (cantidad acotada)\\nFrameReader: COBS + CRC"];
 cmd [label="¿Trama válida?", shape=diamond, style="filled", fillcolor="white"];
 hdl [label="CommandHandler: ejecutar comando,\\nresponder Ack / Nack, alimentar watchdog"];
 act [label="ThrottleController.update():\\nwatchdog, techo, límite de subida, paro"];
 sen [label="Para cada sensor: poll();\\nsi hay muestra, encolar trama Data"];
 tx [label="¿Espacio en el búfer TX?", shape=diamond, style="filled", fillcolor="white"];
 send [label="Enviar trama"]; drop [label="Descartar trama Data\\n(txDropped++)"];
 stat [label="Cada 100 ms: trama Status"];
 st -> cfg -> init -> loop -> rx -> cmd; cmd -> hdl [label="sí"]; cmd -> act [label="no"]; hdl -> act -> sen -> tx; tx -> send [label="sí"]; tx -> drop [label="no"]; send -> stat; drop -> stat; stat -> loop [constraint=false, label="sin esperas"];
}''' % COMMON
G['dg_estados'] = '''digraph G { rankdir=TB; %s nodesep=0.8; ranksep=0.7;
 node [shape=box, style="rounded,filled", width=1.6];
 D [label="DESARMADO\\n(pulso mínimo)", fillcolor="#e8f3ea"]; A [label="ARMADO\\n(acelerador aceptado)", fillcolor="#fbe3e3"]; E [label="PARO DE EMERGENCIA\\n(enclavado, salida en cero)", fillcolor="#f7d0d0"]; FS [label="FALLA SEGURA\\n(watchdog, salida en cero)", fillcolor="#fdf0d8"];
 start [shape=point, width=0.15]; start -> D [label="arranque"];
 D -> A [label="Arm (0xA55A)"]; A -> D [label="Disarm"]; A -> FS [label="sin tramas > 300 ms"]; FS -> D [label="Disarm"];
 D -> E [label="EStop"]; A -> E [label="EStop, sobrecorriente,\\nentrada de paro*"]; FS -> E [label="EStop"]; E -> D [label="ClearEStop (0xA55A)"];
 note [shape=note, label="* Solo si se cablea la línea\\nde sensado del paro físico", fillcolor="#f7f7f7", fontsize=10.5];
}''' % COMMON
G['dg_capas'] = '''digraph G { rankdir=TB; %s nodesep=0.2; ranksep=0.25;
 node [width=2.4];
 ui [label="React UI: views (Monitor, Grabaciones, Dispositivo, Ajustes), components, stores", width=7.5, fillcolor="#f2f2f2"];
 tauri [label="src-tauri: controllers (connection, actuator, device, recording, analysis, settings)", width=7.5];
 svc [label="services::bench (Bench, tick 50 Hz, eventos)", width=7.5, fillcolor="#f2f2f2"];
 {rank=same; act [label="actuators\\nNanoPwm, Manual"]; rec [label="recording\\nCSV + metadatos"]; ana [label="analysis\\nestadística, espectro, curvas"]; saf [label="safety\\nSafetySupervisor"]; }
 {rank=same; dev [label="device\\nsesión con la placa"]; cal [label="calibration\\nmínimos cuadrados"]; prof [label="profile\\nperfiles con suavizado"]; cfg [label="config\\ndefaults.json, settings"]; }
 {rank=same; tr [label="transport\\nserie, simulador"]; proto [label="protocol\\nCOBS, CRC, mensajes"]; dom [label="domain + error"]; }
 ui -> tauri -> svc; svc -> act; svc -> rec; svc -> ana; svc -> saf; act -> dev; rec -> cfg; saf -> prof [style=invis]; ana -> cal [style=invis]; dev -> tr; dev -> proto; cfg -> dom [style=invis];
}''' % COMMON
G['dg_fases'] = '''digraph G { rankdir=TB; %s nodesep=0.6; ranksep=0.5;
 {rank=same; a; b;} {rank=same; c; d;}
 node [shape=box, style="rounded,filled", fillcolor="#f2f2f2", width=2.3];
 a [label="1. Alistamiento\\n· inspección mecánica\\n· registro del montaje\\n· conexión y modo de acelerador\\n· calentamiento y tara"];
 b [label="2. Adquisición\\n· armado con confirmación\\n· perfil o consigna manual\\n· grabación con eventos\\n· paro y desarme"];
 c [label="3. Verificación\\n· tasa de muestreo y pérdidas\\n· deriva de cero\\n· repetibilidad\\n· coherencia física entre T y Q"];
 d [label="4. Postprocesamiento\\n· curvas y coeficientes\\n· eficiencias y g/W\\n· espectros\\n· decisión de diseño"];
 a -> b; b -> c; c -> d; c -> a [label="repetir si no cumple", style=dashed, constraint=false];
}''' % COMMON
G['dg_sensor_integracion'] = '''digraph G { rankdir=TB; %s nodesep=0.5; ranksep=0.45;
 {rank=same; hw; fw; pr;} {rank=same; val; ui; cat;}
 node [width=2.0];
 hw [label="1. Hardware\\npin reservado,\\nmontaje rígido,\\nfiltro RC si aplica"]; fw [label="2. Firmware\\nclase Sensor con poll()\\nno bloqueante"]; pr [label="3. Protocolo\\ncódigo de sensor en\\nProtocol.h e ids.rs"]; cat [label="4. Catálogo\\nsensor_catalog en\\ndefaults.json"]; ui [label="5. Interfaz y análisis\\nunidades, gráficas,\\ncolumnas CSV automáticas"]; val [label="6. Validación\\ncontra patrón externo\\ny registro en docs"];
 hw -> fw -> pr; pr -> cat; ui -> cat [dir=back]; val -> ui [dir=back];
}''' % COMMON
G['dg_surveying'] = '''digraph G { rankdir=TB; %s nodesep=0.5; ranksep=0.4;
 node [width=2.1];
 bench [label="Datos del banco\\nT(u), Q(u), ω, V, I\\ny espectros", fillcolor="#f2f2f2"];
 hover [label="Punto de vuelo estacionario\\nT_h = m·g / N_rotores\\ncon margen 2:1 de empuje"];
 power [label="Potencia por rotor\\nP_mec = Q·ω,  P_e = P_mec / η"];
 endur [label="Autonomía estimada\\nt ≈ E_util / (N · P_e)"];
 vib [label="Vibración en 1× y paso de pala\\n→ aislamiento de cámara / LiDAR"];
 dec [label="Decisión de diseño\\nmotor, hélice, batería,\\ncarga útil, área por vuelo", fillcolor="#f2f2f2"];
 bench -> hover -> power -> endur -> dec; bench -> vib -> dec;
}''' % COMMON
for name, src in G.items():
    open(D+name+'.dot','w').write(src)
    subprocess.run(['dot','-Tpng','-Gdpi=200',D+name+'.dot','-o',F+name+'.png'], check=True)
    print(name)
