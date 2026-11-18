// // src/utils/mailer.js
// const nodemailer = require('nodemailer');

// // Valores hardcodeados tal cual están en Varias.cs
// const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com';
// const SMTP_PORT = Number(process.env.SMTP_PORT || 587);
// const SMTP_USER = process.env.SMTP_USER || 'mail.sistemas.sintecrom@gmail.com';
// const SMTP_PASS = process.env.SMTP_PASS || 'dgbjwkvcqqjaqegr';  // ← Hardcodeada del C#
// const SMTP_FROM_NAME = process.env.SMTP_FROM_NAME || 'Mensaje enviado desde el Aplicativo SRP';

// let transporter = null;

// const getTransporter = () => {
//     if (!transporter) {
//         transporter = nodemailer.createTransport({
//             host: SMTP_HOST,
//             port: SMTP_PORT,
//             secure: SMTP_PORT === 465,   // 587 => STARTTLS (equivale a EnableSsl = true)
//             auth: { 
//                 user: SMTP_USER, 
//                 pass: SMTP_PASS 
//             },
//         });
//     }
//     return transporter;
// };

// /**
//  * Réplica EXACTA de RegistracionNET.Clases.Varias.EnviarEmail(UsuarioTo, Mensaje, Asunto)
//  */
// async function enviarEmail(usuarioTo, mensaje, asunto) {
//     try {
//         const info = await getTransporter().sendMail({
//             from: `"${SMTP_FROM_NAME}" <${SMTP_USER}>`,
//             to: usuarioTo,
//             subject: asunto,
//             text: mensaje,              // IsBodyHtml = false
//             encoding: 'utf8',           // SubjectEncoding/BodyEncoding UTF8
//         });
//         console.log(`✅ [Mailer] Email enviado a ${usuarioTo}: ${info.messageId}`);
//         return true;
//     } catch (ex) {
//         console.error('❌ [Mailer] Error enviando mail a', usuarioTo, ':', ex.message);
//         return false;  // El original también devuelve false y no rompe el flujo
//     }
// }

// module.exports = { enviarEmail };

























// src/utils/mailer.js
const nodemailer = require('nodemailer');

// Valores hardcodeados tal cual están en Varias.cs
const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com';
const SMTP_PORT = Number(process.env.SMTP_PORT || 587);
const SMTP_USER = process.env.SMTP_USER || 'mail.sistemas.sintecrom@gmail.com';
const SMTP_PASS = process.env.SMTP_PASS || 'dgbjwkvcqqjaqegr';
const SMTP_FROM_NAME = process.env.SMTP_FROM_NAME || 'Mensaje enviado desde el Aplicativo SRP';

let transporter = null;

const getTransporter = () => {
    if (!transporter) {
        transporter = nodemailer.createTransport({
            host: SMTP_HOST,
            port: SMTP_PORT,
            secure: SMTP_PORT === 465,
            auth: { 
                user: SMTP_USER, 
                pass: SMTP_PASS 
            },
            // ✅ FIX: Ignorar validación de certificados SSL (paridad con SmtpClient de .NET)
            // Necesario en redes corporativas con proxies que interceptan SSL (Zscaler, BlueCoat, etc.)
            tls: {
                rejectUnauthorized: false
            }
        });
    }
    return transporter;
};

/**
 * Réplica EXACTA de RegistracionNET.Clases.Varias.EnviarEmail(UsuarioTo, Mensaje, Asunto)
 */
async function enviarEmail(usuarioTo, mensaje, asunto) {
    try {
        const info = await getTransporter().sendMail({
            from: `"${SMTP_FROM_NAME}" <${SMTP_USER}>`,
            to: usuarioTo,
            subject: asunto,
            text: mensaje,
            encoding: 'utf8',
        });
        console.log(`✅ [Mailer] Email enviado a ${usuarioTo}: ${info.messageId}`);
        return true;
    } catch (ex) {
        console.error('❌ [Mailer] Error enviando mail a', usuarioTo, ':', ex.message);
        return false;
    }
}

module.exports = { enviarEmail };