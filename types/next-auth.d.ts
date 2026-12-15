import 'next-auth';
import { DefaultSession } from 'next-auth';

declare module 'next-auth' {
  interface Session {
    user: {
      email:      string;
      name:       string;
      image:      string;
      studentId:  number;
      schoolId:   number;
      fullName:   string;
      photoUrl:   string;
    } & DefaultSession['user'];
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    studentId: number;
    schoolId:  number;
    fullName:  string;
    photoUrl:  string;
  }
}
