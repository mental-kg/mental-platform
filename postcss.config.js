// Browsers without CSS :has() (old Opera/Android, TV) still get those rules.
import hasPseudo from 'css-has-pseudo';

export default { plugins: [hasPseudo()] };
