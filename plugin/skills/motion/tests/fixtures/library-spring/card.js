import { motion } from "motion/react";
export const spring = { type: "spring", stiffness: 300, damping: 30 };
export const Card = () => <motion.div animate={{ x: 10 }} transition={spring} />;
