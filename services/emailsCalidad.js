// src/services/emailsCalidad.js
const { dbRegistracionNET } = require('../config/database');
const { enviarEmail } = require('../utils/mailer');

const GRAV_TXT = { 
    '0': '[0, Sin Requerimiento]', 
    '1': '[1, Grave]', 
    '2': '[2, Moderado]', 
    '3': '[3, Leve]' 
};
const UBI_TXT = { 
    '0': '[1, Lado Operador]', 
    '1': '[2, Centro]', 
    '2': '[3, Lado Motor]' 
};

const asRows = (r) => (Array.isArray(r) ? r : (r && Array.isArray(r[0]) ? r[0] : (r ? [r] : [])));

const esFDI = (d) => {
    const desc = String(d.defecto || d.descripcion || '').trim();
    const cod = String(d.codDefecto || '').trim();
    return desc === 'Fuera de Diámetro' || cod === 'FDI';
};

const textoGravedad = (d) => esFDI(d)
    ? '[No Corresponde]'
    : (GRAV_TXT[String(d.codGravedad ?? d.gravedad)] ?? String(d.codGravedad ?? d.gravedad));

const textoUbicacion = (d) => esFDI(d)
    ? '[No Corresponde]'
    : (UBI_TXT[String(d.codUbicacion ?? d.ubicacion)] ?? String(d.codUbicacion ?? d.ubicacion));

/**
 * Réplica EXACTA del bloque de emails de btnConfirma_Click (frmCalidad.cs)
 * ctx = { itemPedidoId, destinoLote, nroMatching, kilosCalidad }
 */
async function enviarMailsCalidad({ itemPedidoId, destinoLote, nroMatching, kilosCalidad, defectos }) {
    console.log(`🔍 [Email] === INICIO enviarMailsCalidad ===`);
    console.log(`🔍 [Email] itemPedidoId: ${itemPedidoId}`);
    console.log(`🔍 [Email] destinoLote: ${destinoLote}`);
    console.log(`🔍 [Email] nroMatching: ${nroMatching}`);
    console.log(`🔍 [Email] kilosCalidad: ${kilosCalidad}`);
    console.log(`🔍 [Email] defectos.length: ${defectos.length}`);
    
    const lista = defectos || [];
    if (lista.length === 0) {
        console.log(`⚠️ [Email] Lista vacía en enviarMailsCalidad`);
        return;
    }

    // Buscar si hay algún FDI
    const fdiIndex = lista.findIndex(esFDI);
    console.log(`🔍 [Email] fdiIndex: ${fdiIndex}`);









    // // Si viene de RECHAZADO, usar el mensaje ya armado y los destinatarios del SP
    // if (payload.esRechazo && payload.mensajePersonalizado) {
    //     const lista = payload.destinatarios || [];
    //     for (const d of lista) {
    //         if (!d.mailTo) continue;
    //         await enviarEmail(d.mailTo, d.asunto, payload.mensajePersonalizado);
    //         // ↑ usar la MISMA función de envío que ya usan en "envío a calidad"
    //     }
    //     return;
    // }












    // ============ CASO A: FUERA DE DIÁMETRO ============
    if (fdiIndex !== -1) {
        console.log(`🔍 [Email] === CASO FDI detectado ===`);
        const fdi = lista[fdiIndex];
        
        // SP_TraerMails @Evento='FUERADIAMETRO'
        console.log(`🔍 [Email] Ejecutando SP_TraerMails @Evento='FUERADIAMETRO'`);
        const mailsRows = asRows(await dbRegistracionNET.raw(
            `EXEC dbo.SP_TraerMails @Evento=?`, ['FUERADIAMETRO']));
        console.log(`🔍 [Email] SP_TraerMails FUERADIAMETRO devolvió ${mailsRows.length} filas`);
        
        if (mailsRows.length === 0) {
            console.log(`⚠️ [Email] SP_TraerMails FUERADIAMETRO no devolvió filas, saliendo`);
            return;
        }
        
        // SP_TraerDatosMensaje @ItemPedido_ID=Inicial.sPedidoID
        console.log(`🔍 [Email] Ejecutando SP_TraerDatosMensaje @ItemPedido_ID='${itemPedidoId}'`);
        const msgRows = asRows(await dbRegistracionNET.raw(
            `EXEC dbo.SP_TraerDatosMensaje @ItemPedido_ID=?`, [itemPedidoId || '']));
        console.log(`🔍 [Email] SP_TraerDatosMensaje devolvió ${msgRows.length} filas`);

        if (msgRows.length === 0) {
            console.log(`⚠️ [Email] SP_TraerDatosMensaje no devolvió filas, saliendo`);
            return;
        }

        const datos = msgRows[0];
        const notaProd = fdi.nota || '';

        // Por cada fila de SP_TraerMails (igual que el while (Dr.Read()))
        for (const m of mailsRows) {
            console.log(`🔍 [Email] Enviando mail FDI a: ${m.MailTo}`);
            let mensaje =
                `Cliente: ${datos.CLIENTE || ''}\r\n` +
                `Nota Pedido: ${datos.DETALLE_PEDIDO || ''}\r\n` +
                `Ítem: ${datos.ITEM || ''}\r\n` +
                `Clon: ${datos.CLON || ''}\r\n` +
                `Motivo Retención: ${m.Mensaje || ''}\r\n`;
            
            if (notaProd !== '') {
                mensaje += `Nota Producción: ${notaProd}\r\n`;
            }
            
            await enviarEmail(m.MailTo, mensaje, m.Asunto);
        }
        console.log(`✅ [Email] Mails FDI enviados`);
        return;
    }

    // ============ CASO B: ENVIOCALIDAD (cualquier otro defecto) ============
    console.log(`🔍 [Email] === CASO ENVIOCALIDAD (sin FDI) ===`);
    
    let defectosTxt = '';
    let notasTxt = '';
    
    for (let z = 0; z < lista.length; z++) {
        const d = lista[z];
        defectosTxt += `${d.defecto || d.descripcion} - ${textoGravedad(d)} - ${textoUbicacion(d)}\r\n`;
        const n = (d.nota || '').trim();
        if (n !== '') notasTxt += n + '\r\n';
    }

    const kilosFmt = Number(kilosCalidad || 0).toLocaleString('es-AR', { 
        maximumFractionDigits: 0 
    });

    let mensaje =
        `Material enviado desde Producción a Calidad.\r\n\r\n` +
        `- Serie-Lote Destino:  ${destinoLote || ''}\r\n` +
        `- Nro.Matching:  ${nroMatching || ''}\r\n` +
        `- Kilos Rechazados:  ${kilosFmt}\r\n\r\n` +
        `MOTIVOS:  \r\n\r\n` +
        `- Defectos detectados:  ${defectosTxt}`;
    
    if (notasTxt !== '') {
        mensaje += `- Nota Produccion:  ${notasTxt}`;
    }

    console.log(`🔍 [Email] Mensaje construido, ejecutando SP_TraerMails @Evento='ENVIOCALIDAD'`);
    
    // SP_TraerMails @Evento='ENVIOCALIDAD'
    const mailsRows = asRows(await dbRegistracionNET.raw(
        `EXEC dbo.SP_TraerMails @Evento=?`, ['ENVIOCALIDAD']));
    console.log(`🔍 [Email] SP_TraerMails ENVIOCALIDAD devolvió ${mailsRows.length} filas`);
    
    if (mailsRows.length === 0) {
        console.log(`⚠️ [Email] SP_TraerMails ENVIOCALIDAD no devolvió filas, no se envían mails`);
        return;
    }
    
    for (const m of mailsRows) {
        console.log(`🔍 [Email] Enviando mail ENVIOCALIDAD a: ${m.MailTo}`);
        await enviarEmail(m.MailTo, mensaje, m.Asunto);
    }
    
    console.log(`✅ [Email] Mails ENVIOCALIDAD enviados`);
}

module.exports = { enviarMailsCalidad };