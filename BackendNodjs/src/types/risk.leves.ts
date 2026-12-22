//Creamos un tipo de dato para los niveles de riesgo que puede tener un dominio evitando que se 
//exporten de verifiacionService hacia dominio evitando dependencias circulares.
export type RiskLevel = 'ok' | 'low' | 'medium' | 'high' | 'blocked';