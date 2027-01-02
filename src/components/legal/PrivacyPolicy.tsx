import Link from "next/link";
import type { LegalSeller } from "@/lib/legal/seller";
import { LegalPage, SicLink } from "./LegalPage";

export function PrivacyPolicy({ seller }: { seller: LegalSeller }) {
  return <LegalPage eyebrow="Tus datos, tu elección" lead="Política de" accent="privacidad" effectiveDate={seller.effectiveDate}>
    <section><h2>Quién responde por tus datos</h2>
      <p>Novi es un servicio de invitaciones digitales. El responsable de tus datos es <strong>{seller.name}</strong>, NIT {seller.nit}, con domicilio en {seller.city} y dirección {seller.address}. Atiende las consultas y los reclamos directamente, en <a href={`mailto:${seller.email}`}>{seller.email}</a> y en el WhatsApp <a href={seller.phone.url}>{seller.phone.label}</a>.</p></section>
    <section><h2>Qué datos usamos y para qué</h2><ul>
      <li><strong>Tu solicitud:</strong> nombre, contacto, tipo y fecha del evento, diseño, extras y mensaje. Los usamos para responderte y preparar tu pedido.</li>
      <li><strong>Tu invitación:</strong> los datos del evento, los textos, las fotos y la música que nos envías. Los usamos para crearla y publicarla.</li>
      <li><strong>Tus invitados:</strong> si contratas la gestión de invitados, los nombres, los cupos, las respuestas y el contacto que escribas. Los usamos para mostrarte quién asiste.</li>
      <li><strong>Tus pagos:</strong> valor, fecha, medio de pago, estado y número de transacción o comprobante. Los usamos para confirmar tu pedido y llevar nuestras cuentas.</li>
      <li><strong>El uso del sitio:</strong> visitas y acciones relacionadas con tu solicitud. Las usamos para que el servicio funcione, evitar abusos y saber qué mejorar.</li></ul>
      <p>No te pedimos datos sensibles, como los de salud o religión. Si tu celebración revela alguno, tú decides si lo incluyes.</p></section>
    <section><h2>Pagos en línea</h2>
      <p>Los pagos en línea se hacen en la página de Wompi, que trata tus datos según su propia política. Novi no recibe ni guarda el número de tu tarjeta ni las claves de tu banco. Wompi solo nos informa el valor, el medio de pago, el estado y el número de la transacción.</p>
      <p>También registramos los pagos por transferencia, con el comprobante que nos envías.</p></section>
    <section><h2>Fotos y datos de menores de edad</h2>
      <p>Muchas invitaciones son para menores de edad. Solo usamos sus datos y sus fotos con la autorización de su madre, su padre o su representante legal, que debe tener en cuenta la opinión del menor. Los usamos únicamente para la invitación.</p>
      <p>Si nos envías fotos o datos de otras personas, confirmas que tienes su permiso.</p></section>
    <section><h2>Quién puede ver la invitación</h2>
      <p>La invitación publicada la puede ver cualquier persona que tenga el enlace. Evita incluir datos que no quieras compartir. Solo la mostramos como ejemplo de nuestro trabajo si nos das permiso.</p></section>
    <section><h2>Con quién compartimos datos</h2><p>No vendemos tus datos. Los tratan estos proveedores, solo para prestar el servicio:</p><ul>
      <li><strong>Supabase:</strong> guarda la base de datos y los archivos.</li>
      <li><strong>Vercel:</strong> aloja el sitio y las invitaciones.</li>
      <li><strong>Wompi:</strong> procesa los pagos en línea.</li>
      <li><strong>WhatsApp:</strong> cuando nos escribes, o cuando tus invitados confirman por ese medio.</li>
      <li><strong>Meta:</strong> solo si aceptas la medición publicitaria.</li></ul>
      <p>Algunos guardan o procesan datos fuera de Colombia, por ejemplo en Estados Unidos.</p></section>
    <section><h2>Publicidad y cookies</h2>
      <p>Solo si aceptas, medimos con Meta si nuestros anuncios funcionan. En ese caso Meta recibe las páginas que visitas, tu dirección IP, identificadores del navegador, los clics para escribirnos por WhatsApp, el envío de tu solicitud y el valor de tu compra. No le enviamos tu nombre, tu teléfono, tu correo ni tus mensajes.</p>
      <p>Rechazar no cambia el servicio. Puedes cambiar de opinión en <strong>Preferencias de privacidad</strong>, al final del sitio. Dejamos de enviar datos nuevos, pero no podemos retirar los que Meta ya recibió.</p>
      <p>Una cookie propia recuerda tu elección durante 180 días. Tu navegador también guarda borradores del formulario para que no pierdas lo que escribiste.</p></section>
    <section><h2>Cuánto tiempo guardamos tus datos</h2><ul>
      <li><strong>Solicitudes que no terminan en pedido:</strong> 12 meses.</li>
      <li><strong>Fotos, datos del evento e invitados:</strong> hasta 9 meses después del evento.</li>
      <li><strong>Pedidos y pagos:</strong> el tiempo que exijan las normas contables y tributarias.</li></ul>
      <p>Puedes pedirnos que los borremos antes, salvo los que la ley nos obligue a conservar.</p></section>
    <section><h2>Tus derechos</h2>
      <p>Puedes conocer, actualizar y corregir tus datos, pedir prueba de tu autorización, saber cómo los usamos, retirar tu autorización y pedir que los borremos. Es gratis.</p>
      <p>Escríbenos con tu nombre, lo que necesitas y una forma de responderte. Podemos pedirte algo que confirme tu identidad. No envíes contraseñas ni códigos.</p><ul>
      <li><strong>Consultas:</strong> respondemos en máximo 10 días hábiles. Si necesitamos más tiempo, te avisamos y respondemos en 5 días hábiles más.</li>
      <li><strong>Reclamos:</strong> respondemos en máximo 15 días hábiles. Si necesitamos más tiempo, te avisamos y respondemos en 8 días hábiles más.</li></ul>
      <p>Si no quedas conforme, puedes acudir a la <SicLink />.</p></section>
    <section><h2>Cambios en esta política</h2>
      <p>Si cambiamos algo importante, lo avisaremos aquí antes de aplicarlo. Te pediremos una nueva autorización cuando haga falta. Conservaremos nuestras bases de datos mientras Novi preste el servicio y durante los plazos indicados arriba.</p>
      <p>Las compras se rigen por nuestras <Link href="/condiciones">condiciones de venta</Link>.</p></section>
  </LegalPage>;
}
