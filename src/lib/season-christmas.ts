// Words of the Christmas 2026 card. English is Maria Barile's original; Portuguese and Spanish are
// translations of it. The greeting is the visitor's own message and is never signed by Maria.
export interface ChristmasCopy {
  tagline: string; title: string; hint: string; star: string; skip: string; call: string;
  letterTitle: string; paragraphs: string[]; wish: string; closing: string; role: string; motto: string;
  whatsapp: string; copy: string; link: string; copied: string; linkCopied: string; copyFailed: string; shareLine: string;
  ownTitle: string; ownText: string; to: string; from: string; ownWhatsapp: string; ownCopy: string; privacy: string; back: string;
  greetHello: string; greetHelloTo: string; greetBody: string; greetSign: string; greetShare: string;
  gotFrom: string; gotPlain: string;
}

export const CHRISTMAS: Record<"en" | "pt" | "es", ChristmasCopy> = {
  en: {
    tagline: "The Woman of Steel",
    title: "A Christmas Surprise for You",
    hint: "Tap the golden star to open your surprise.",
    star: "Open your Christmas surprise",
    skip: "Continue to the site",
    call: "A Christmas message from Maria",
    letterTitle: "My Christmas Message",
    paragraphs: [
      "May the birth of Baby Jesus renew our faith and hope this Christmas. May His divine light illuminate our homes, fill our hearts with love, and inspire us to live with peace, kindness, generosity, and compassion.",
      "May this sacred season remind us to look back on our journey with gratitude, cherish the privilege of sharing precious moments with our loved ones, and embrace the future with renewed faith and optimism.",
      "May the true spirit of Christmas — rooted in love, unity, faith, and service to others — remain alive in our hearts throughout 2027.",
      "May the magic of this season become sincere hugs, shared smiles, unforgettable moments, and blessings for every family.",
      "From the bottom of my heart, I wish you and your family a blessed Christmas and a prosperous New Year.",
      "May God bless your home, protect your family, and grant you health, peace, love, and prosperity.",
    ],
    wish: "Merry Christmas and Happy New Year 2027!",
    closing: "With love and gratitude,",
    role: "Founder & Editor — A Mulher de Aço | The Woman of Steel",
    motto: "With grace, she shines. With strength, she grows.",
    whatsapp: "Share on WhatsApp", copy: "Copy the message", link: "Share the link",
    copied: "Message copied.", linkCopied: "Link copied.", copyFailed: "Your browser blocked copying. Select the text and copy it.",
    shareLine: "Merry Christmas! A Christmas message from Maria Barile, A Mulher de Aço:",
    ownTitle: "Send your own greeting", ownText: "Add the names and share it with family and friends.",
    to: "To", from: "From", ownWhatsapp: "Send on WhatsApp", ownCopy: "Copy the greeting",
    privacy: "Names stay on your device and in the link you share. We do not store them.",
    back: "Return to the site",
    greetHello: "Merry Christmas!", greetHelloTo: "Merry Christmas, {to}!",
    greetBody: "May the birth of Jesus renew your faith, fill your heart with love, and bring peace, light and joy into your home. May 2027 be a year of blessings, good health and beautiful new beginnings.",
    greetSign: "With love, {from}", greetShare: "Open your Christmas surprise:",
    gotFrom: "A greeting from {from}", gotPlain: "A greeting for you",
  },
  pt: {
    tagline: "The Woman of Steel",
    title: "Uma Surpresa de Natal para Você",
    hint: "Toque na estrela dourada para abrir a sua surpresa.",
    star: "Abrir a sua surpresa de Natal",
    skip: "Continuar para o site",
    call: "Uma mensagem de Natal da Maria",
    letterTitle: "Minha Mensagem de Natal",
    paragraphs: [
      "Que o nascimento do Menino Jesus renove a nossa fé e a nossa esperança neste Natal. Que a Sua luz divina ilumine os nossos lares, encha os nossos corações de amor e nos inspire a viver com paz, bondade, generosidade e compaixão.",
      "Que este tempo sagrado nos lembre de olhar com gratidão para a nossa caminhada, valorizar o privilégio de compartilhar momentos preciosos com quem amamos e abraçar o futuro com fé e otimismo renovados.",
      "Que o verdadeiro espírito do Natal — enraizado no amor, na união, na fé e no serviço ao próximo — permaneça vivo em nossos corações durante todo o ano de 2027.",
      "Que a magia deste tempo se transforme em abraços sinceros, sorrisos compartilhados, momentos inesquecíveis e bênçãos para cada família.",
      "Do fundo do meu coração, desejo a você e à sua família um Natal abençoado e um próspero Ano Novo.",
      "Que Deus abençoe o seu lar, proteja a sua família e lhe conceda saúde, paz, amor e prosperidade.",
    ],
    wish: "Feliz Natal e um Feliz Ano Novo de 2027!",
    closing: "Com amor e gratidão,",
    role: "Fundadora e Editora — A Mulher de Aço | The Woman of Steel",
    motto: "Com graça, ela brilha. Com força, ela cresce.",
    whatsapp: "Compartilhar no WhatsApp", copy: "Copiar a mensagem", link: "Compartilhar o link",
    copied: "Mensagem copiada.", linkCopied: "Link copiado.", copyFailed: "O navegador bloqueou a cópia. Selecione o texto e copie.",
    shareLine: "Feliz Natal! Uma mensagem de Natal de Maria Barile, A Mulher de Aço:",
    ownTitle: "Envie a sua própria saudação", ownText: "Escreva os nomes e compartilhe com a família e os amigos.",
    to: "Para", from: "De", ownWhatsapp: "Enviar pelo WhatsApp", ownCopy: "Copiar a saudação",
    privacy: "Os nomes ficam no seu aparelho e no link que você compartilhar. Nós não os armazenamos.",
    back: "Voltar ao site",
    greetHello: "Feliz Natal!", greetHelloTo: "Feliz Natal, {to}!",
    greetBody: "Que o nascimento de Jesus renove a sua fé, encha o seu coração de amor e traga paz, luz e alegria ao seu lar. Que 2027 seja um ano de bênçãos, saúde e lindos recomeços.",
    greetSign: "Com amor, {from}", greetShare: "Abra a sua surpresa de Natal:",
    gotFrom: "Uma saudação de {from}", gotPlain: "Uma saudação para você",
  },
  es: {
    tagline: "The Woman of Steel",
    title: "Una Sorpresa de Navidad para Ti",
    hint: "Toca la estrella dorada para abrir tu sorpresa.",
    star: "Abrir tu sorpresa de Navidad",
    skip: "Continuar al sitio",
    call: "Un mensaje de Navidad de Maria",
    letterTitle: "Mi Mensaje de Navidad",
    paragraphs: [
      "Que el nacimiento del Niño Jesús renueve nuestra fe y nuestra esperanza en esta Navidad. Que Su luz divina ilumine nuestros hogares, llene nuestros corazones de amor y nos inspire a vivir con paz, bondad, generosidad y compasión.",
      "Que este tiempo sagrado nos recuerde mirar con gratitud el camino recorrido, valorar el privilegio de compartir momentos preciosos con nuestros seres queridos y abrazar el futuro con fe y optimismo renovados.",
      "Que el verdadero espíritu de la Navidad — arraigado en el amor, la unidad, la fe y el servicio a los demás — permanezca vivo en nuestros corazones durante todo el 2027.",
      "Que la magia de este tiempo se convierta en abrazos sinceros, sonrisas compartidas, momentos inolvidables y bendiciones para cada familia.",
      "Desde el fondo de mi corazón, te deseo a ti y a tu familia una Navidad bendecida y un próspero Año Nuevo.",
      "Que Dios bendiga tu hogar, proteja a tu familia y te conceda salud, paz, amor y prosperidad.",
    ],
    wish: "¡Feliz Navidad y Feliz Año Nuevo 2027!",
    closing: "Con amor y gratitud,",
    role: "Fundadora y Editora — A Mulher de Aço | The Woman of Steel",
    motto: "Con gracia, ella brilla. Con fuerza, ella crece.",
    whatsapp: "Compartir por WhatsApp", copy: "Copiar el mensaje", link: "Compartir el enlace",
    copied: "Mensaje copiado.", linkCopied: "Enlace copiado.", copyFailed: "El navegador bloqueó la copia. Selecciona el texto y cópialo.",
    shareLine: "¡Feliz Navidad! Un mensaje de Navidad de Maria Barile, A Mulher de Aço:",
    ownTitle: "Envía tu propio saludo", ownText: "Escribe los nombres y compártelo con familiares y amigos.",
    to: "Para", from: "De", ownWhatsapp: "Enviar por WhatsApp", ownCopy: "Copiar el saludo",
    privacy: "Los nombres quedan en tu dispositivo y en el enlace que compartas. No los almacenamos.",
    back: "Volver al sitio",
    greetHello: "¡Feliz Navidad!", greetHelloTo: "¡Feliz Navidad, {to}!",
    greetBody: "Que el nacimiento de Jesús renueve tu fe, llene tu corazón de amor y traiga paz, luz y alegría a tu hogar. Que 2027 sea un año de bendiciones, salud y hermosos comienzos.",
    greetSign: "Con amor, {from}", greetShare: "Abre tu sorpresa de Navidad:",
    gotFrom: "Un saludo de {from}", gotPlain: "Un saludo para ti",
  },
};

export function greetingText(c: ChristmasCopy, to: string, from: string): string {
  return [
    to ? c.greetHelloTo.replace("{to}", () => to) : c.greetHello,
    c.greetBody,
    from ? c.greetSign.replace("{from}", () => from) : "",
  ].filter(Boolean).join("\n\n");
}
